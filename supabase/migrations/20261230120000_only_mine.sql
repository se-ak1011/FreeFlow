-- A to-do or a daily thing that someone keeps to themselves: their partner doesn't see that it is there.
alter table public.tasks add column private_to uuid references public.profiles (id) on delete cascade;
alter table public.routine_items add column private_to uuid references public.profiles (id) on delete cascade,
  add constraint private_not_for_kids check (private_to is null or not for_kids);
comment on column public.tasks.private_to is 'Only this person sees it. Always the one it is for.';

/* What is given to someone else, or to either of the two, can't stay private: phones with an earlier version don't know about it.
   Neither can what the other one asked for, or it would disappear from their list. */
create function public.keep_private() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.assigned_to is distinct from new.private_to or new.created_by is distinct from new.private_to then new.private_to := null; end if;
  return new;
end;
$$;
create trigger keep_private before insert or update on public.tasks for each row when (new.private_to is not null) execute function public.keep_private();

drop policy "members manage" on public.tasks;
create policy "members manage" on public.tasks for all to authenticated
  using (public.is_member(relationship_id) and (private_to is null or private_to = (select auth.uid())))
  with check (public.is_member(relationship_id) and (private_to is null or private_to = (select auth.uid())));
drop policy "members manage" on public.routine_items;
create policy "members manage" on public.routine_items for all to authenticated
  using (public.is_member(relationship_id) and (private_to is null or private_to = (select auth.uid())))
  with check (public.is_member(relationship_id) and (private_to is null or private_to = (select auth.uid())));

/* Whether someone else keeps this to themselves. Says nothing about what it is. */
create function public.is_kept(item uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tasks where id = item and private_to <> auth.uid())
    or exists (select 1 from public.routine_items where id = item and private_to <> auth.uid());
$$;
revoke execute on function public.is_kept(uuid) from public, anon;
grant execute on function public.is_kept(uuid) to authenticated;

-- What hangs on it stays private too: the tasks inside, that someone is busy with it, and when it was done.
drop policy "members manage" on public.task_steps;
create policy "members manage" on public.task_steps for all to authenticated
  using (public.is_member(relationship_id) and not public.is_kept(task_id)) with check (public.is_member(relationship_id) and not public.is_kept(task_id));
drop policy "members read" on public.activities;
create policy "members read" on public.activities for select to authenticated
  using (person_id = (select auth.uid()) or (public.is_member(relationship_id) and not public.is_kept(item_id)));
drop policy "members manage" on public.day_marks;
create policy "members manage" on public.day_marks for all to authenticated
  using (public.is_member(relationship_id) and not public.is_kept(item_id)) with check (public.is_member(relationship_id) and not public.is_kept(item_id));

-- What someone wrote down for themselves was theirs already, only the other could see it.
update public.tasks t set private_to = t.assigned_to
  where t.completed_at is null and t.assigned_to = t.created_by
    and exists (select 1 from public.relationships r where r.id = t.relationship_id and r.kind = 'couple');

-- FOR TESTING ONLY. A PIN without a password or a code from an email. Before the app is public:
--   revoke execute on function public.choose_pin(text) from authenticated;
-- and `easyPin` in src/features/account/proof.tsx goes to false.
create function public.choose_pin(pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return jsonb_build_object('error', 'not_authenticated'); end if;
  if pin is null or pin !~ '^[0-9]{4}$' then raise exception 'invalid_pin'; end if;
  insert into public.locked_tries (user_id, what, pin_hash) values (auth.uid(), 'pin', extensions.crypt(pin, extensions.gen_salt('bf', 10)))
    on conflict (user_id, what) do update set pin_hash = excluded.pin_hash, wrong = 0, blocked_until = null;
  return jsonb_build_object('notes', public.unsealed_notes());
end;
$$;
revoke execute on function public.choose_pin(text) from public, anon;
grant execute on function public.choose_pin(text) to authenticated;
