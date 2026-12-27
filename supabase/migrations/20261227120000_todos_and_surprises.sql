-- What was a task is now a to-do, with tasks inside. The table keeps its name, for phones with an earlier version.
alter table public.tasks add unique (id, relationship_id);
create table public.task_steps (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  relationship_id uuid not null,
  title text not null check (char_length(title) between 1 and 200),
  -- Its place in the list.
  place int not null default 0,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (task_id, relationship_id) references public.tasks (id, relationship_id) on update cascade on delete cascade
);
create index on public.task_steps (task_id);
alter table public.task_steps enable row level security;
revoke all on public.task_steps from anon, authenticated;
grant select, insert, update, delete on public.task_steps to authenticated;
create policy "members manage" on public.task_steps for all to authenticated
  using (public.is_member(relationship_id)) with check (public.is_member(relationship_id));

-- A surprise for your partner when they get a to-do done. Until then nobody but whoever hid it can find out that it is there.
-- Each of the two can hide one, so that hiding one tells nothing about the other either.
create table public.task_rewards (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  relationship_id uuid not null,
  made_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  words text not null default '' check (char_length(words) <= 1000),
  photo_path text check (char_length(photo_path) <= 200),
  created_at timestamptz not null default now(),
  -- Written only by the trigger below.
  won_by uuid references public.profiles (id) on delete set null,
  won_at timestamptz,
  unique (task_id, made_by),
  check (words <> '' or photo_path is not null),
  foreign key (task_id, relationship_id) references public.tasks (id, relationship_id) on update cascade on delete cascade
);
create index on public.task_rewards (photo_path) where photo_path is not null;
create index on public.task_rewards (won_by);
alter table public.task_rewards enable row level security;
revoke all on public.task_rewards from anon, authenticated;
grant select, insert (task_id, relationship_id, words, photo_path), update (words, photo_path), delete on public.task_rewards to authenticated;
create policy "whoever hid it, and whoever earned it" on public.task_rewards for select to authenticated
  using (public.is_member(relationship_id) and (select auth.uid()) in (made_by, won_by));
create policy "hide with an open to-do" on public.task_rewards for insert to authenticated
  with check (made_by = (select auth.uid()) and public.is_member(relationship_id)
    and exists (select 1 from public.tasks t where t.id = task_id and t.completed_at is null));
create policy "change own" on public.task_rewards for update to authenticated
  using (made_by = (select auth.uid()) and public.is_member(relationship_id)) with check (made_by = (select auth.uid()));
create policy "take own back" on public.task_rewards for delete to authenticated
  using (made_by = (select auth.uid()) and public.is_member(relationship_id));
create trigger own_file before insert or update on public.task_rewards for each row execute function public.own_file_only('photo_path');

-- It belongs to the other person once the to-do says that they did it, and goes back into hiding if that turns out to be a mistake.
create function public.hand_out_rewards() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.task_rewards r set
    won_by = case when new.completed_at is not null and new.completed_by <> r.made_by then new.completed_by end,
    won_at = case when new.completed_at is not null and new.completed_by <> r.made_by then coalesce(r.won_at, now()) end
  where r.task_id = new.id;
  return null;
end;
$$;
revoke execute on function public.hand_out_rewards() from public, anon, authenticated;
create trigger rewards after update of completed_at, completed_by on public.tasks for each row execute function public.hand_out_rewards();

-- Its photos are at <who hid it>/<file>. Only that person can add or remove them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('rewards', 'rewards', false, 15728640, array['image/jpeg']);
create policy "open surprises of your own or that you earned" on storage.objects for select to authenticated
  using (bucket_id = 'rewards' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.task_rewards r where r.photo_path = name and r.won_by = (select auth.uid()))));
create policy "hide surprises of your own" on storage.objects for insert to authenticated
  with check (bucket_id = 'rewards' and (storage.foldername(name))[1] = (select auth.uid())::text and not (select public.is_child_tablet()));
create policy "take surprises of your own back" on storage.objects for delete to authenticated
  using (bucket_id = 'rewards' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- The kids have a tab now. Pages that someone arranged get it once.
update public.personal_settings set layouts = jsonb_set(layouts, '{start}', layouts -> 'start' || '[{"id": "kids", "wide": true, "folded": true}]')
  where jsonb_typeof(layouts -> 'start') = 'array' and not layouts -> 'start' @> '[{"id": "kids"}]';
