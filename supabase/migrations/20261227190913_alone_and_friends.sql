-- Free-Flow for someone alone, and for two friends or housemates, next to couples.
--
-- Someone alone has a space of their own. Two housemates share a space for the household, and each keeps a space of
-- their own next to it, for what isn't the other's business: money, plans, goals, kids. The rules stay the same: you can
-- open what is in a space that you are in.

alter table public.relationships add column kind text not null default 'couple' check (kind in ('couple', 'solo', 'housemates'));
-- Whether this is someone's own space. Everybody has at most one of those, and at most one that they share.
alter table public.relationship_members add column own boolean not null default false;
drop index public.one_active_relationship;
create unique index one_active_relationship on public.relationship_members (user_id, own) where left_at is null;

-- What a partner may read, a housemate may not: profiles with sizes and wishes, energy, each other's own businesses.
create or replace function public.is_partner(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.relationship_members me
    join public.relationship_members them using (relationship_id)
    join public.relationships r on r.id = me.relationship_id and r.kind = 'couple'
    where me.user_id = auth.uid() and me.left_at is null
      and them.user_id = other and them.left_at is null
      and other <> auth.uid()
  );
$$;
/* Partners and housemates: they know each other's name. */
create function public.lives_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.relationship_members me
    join public.relationship_members them using (relationship_id)
    where me.user_id = auth.uid() and me.left_at is null
      and them.user_id = other and them.left_at is null
      and other <> auth.uid()
  );
$$;
revoke execute on function public.lives_with(uuid) from public, anon;
grant execute on function public.lives_with(uuid) to authenticated;
drop policy "read self and partner" on public.profiles;
create policy "read self and who you share with" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.lives_with(id));

/* Gets the right space ready for how someone wants to use the app. Nothing in it gets lost. Not while someone else is in it: they would suddenly see more, or less. */
create function public.open_space(as_kind text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  shared public.relationships;
  mine public.relationships;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if as_kind is null or as_kind not in ('couple', 'solo', 'housemates') then raise exception 'not_allowed'; end if;
  -- One at a time, also when someone taps twice.
  perform 1 from public.profiles where id = me for update;
  select r.* into shared from public.relationships r join public.relationship_members m on m.relationship_id = r.id
    where m.user_id = me and m.left_at is null and not m.own for update of r;
  if shared.kind = as_kind then return shared.id; end if;
  if shared.id is not null and exists (select 1 from public.relationship_members where relationship_id = shared.id and user_id <> me and left_at is null) then
    raise exception 'already_connected';
  end if;
  select r.* into mine from public.relationships r join public.relationship_members m on m.relationship_id = r.id
    where m.user_id = me and m.left_at is null and m.own for update of r;

  -- What a housemate who left had put there doesn't move into anything else.
  if shared.closed and mine.id is not null then raise exception 'space_closed'; end if;

  -- A shared space without anybody else in it becomes your own. If there is one already, what is in it moves there.
  if shared.id is not null then
    delete from public.partner_invitations where relationship_id = shared.id and accepted_at is null;
    if mine.id is null then
      update public.relationships set kind = 'solo' where id = shared.id returning * into mine;
      update public.relationship_members set own = true where relationship_id = shared.id and user_id = me;
    else
      perform public.move_space(shared.id, mine.id, me);
    end if;
  end if;
  if mine.id is null then
    insert into public.relationships (kind) values ('solo') returning * into mine;
    insert into public.relationship_members (relationship_id, user_id, own) values (mine.id, me, true);
  end if;

  if as_kind = 'couple' then
    update public.relationships set kind = 'couple' where id = mine.id;
    update public.relationship_members set own = false where relationship_id = mine.id and user_id = me;
  elsif as_kind = 'housemates' then
    insert into public.relationships (kind) values ('housemates') returning * into shared;
    insert into public.relationship_members (relationship_id, user_id) values (shared.id, me);
    return shared.id;
  end if;
  return mine.id;
end;
$$;
revoke execute on function public.open_space(text) from public, anon;
grant execute on function public.open_space(text) to authenticated;

-- House bills that two housemates split.
create table public.split_bills (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  category text not null default 'home' check (char_length(category) <= 30),
  -- The whole bill.
  amount numeric(12, 2) not null check (amount > 0),
  repeats text not null default 'monthly' check (repeats in ('once', 'weekly', 'monthly', 'quarterly', 'yearly')),
  starts_on date not null,
  ends_on date,
  -- Whose account it leaves, and how much of it is their own part, in percent. The rest is for the other.
  paid_by uuid not null,
  payer_share numeric(5, 2) not null default 50 check (payer_share between 0 and 100),
  created_at timestamptz not null default now(),
  unique (id, relationship_id),
  foreign key (relationship_id, paid_by) references public.relationship_members (relationship_id, user_id) on delete cascade,
  check (ends_on is null or ends_on >= starts_on)
);
create index on public.split_bills (relationship_id);

-- One time that a bill came: what it was if it was different, and when the other paid their part back.
create table public.split_dues (
  bill_id uuid not null,
  relationship_id uuid not null,
  due_on date not null,
  amount numeric(12, 2) check (amount > 0),
  settled_at timestamptz,
  primary key (bill_id, due_on),
  foreign key (bill_id, relationship_id) references public.split_bills (id, relationship_id) on delete cascade
);
do $$
declare t text;
begin
  foreach t in array array['split_bills', 'split_dues'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "members manage" on public.%I for all to authenticated
      using (public.is_member(relationship_id)) with check (public.is_member(relationship_id))', t);
  end loop;
end $$;

/* Puts everything of one space into another, and removes the one it came from. Only for the functions here. */
create function public.move_space(from_space uuid, to_space uuid, me uuid) returns void
language plpgsql set search_path = '' as $$
declare t text;
begin
  -- A step that both ticked is ticked once.
  delete from public.money_steps a using public.money_steps b where a.relationship_id = from_space and b.relationship_id = to_space and a.step = b.step;
  foreach t in array array['tasks', 'shopping_lists', 'event_tags', 'events', 'household_notes',
                           'goals', 'conversations', 'check_ins', 'interpretations', 'quick_notes', 'locked_notes',
                           'money_items', 'money_pots', 'money_steps', 'wishes', 'businesses',
                           'children', 'kid_items', 'kid_jobs', 'kid_wishes', 'kid_wants', 'routine_items', 'day_marks', 'meals', 'fridge_items'] loop
    execute format('update public.%I set relationship_id = $1 where relationship_id = $2', t) using to_space, from_space;
  end loop;
  -- Only now: who something is for points at this person in the space.
  delete from public.relationship_members where relationship_id = from_space and user_id = me;
  delete from public.relationships where id = from_space;
end;
$$;
revoke execute on function public.move_space(uuid, uuid, uuid) from public, anon, authenticated;

/* With a code from the other one. `as_kind` is what the one with the code expects, so that nobody shares more than they meant to. */
create function public.join_space(invite_code text, as_kind text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  invite public.partner_invitations;
  rel public.relationships;
  mine uuid;
  own_space uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  select * into invite from public.partner_invitations
    where code = upper(regexp_replace(invite_code, '[^A-Za-z0-9]', '', 'g'))
    for update;
  if invite.id is null or invite.accepted_at is not null or invite.expires_at < now() then
    raise exception 'invalid_invitation';
  end if;
  if invite.created_by = me then raise exception 'own_invitation'; end if;

  select * into rel from public.relationships where id = invite.relationship_id for update;
  if (select count(*) from public.relationship_members where relationship_id = rel.id and left_at is null) <> 1 then
    raise exception 'invalid_invitation';
  end if;
  if rel.kind is distinct from as_kind then
    raise exception using message = case when rel.kind = 'couple' then 'code_for_partners' else 'code_for_friends' end;
  end if;
  if rel.closed and not exists (select 1 from public.relationship_members where relationship_id = rel.id and user_id = me) then
    raise exception 'relationship_closed';
  end if;

  if as_kind = 'housemates' then
    -- What was only yours stays only yours. Refuses if you share with someone.
    perform public.open_space('solo');
    insert into public.relationship_members (relationship_id, user_id) values (rel.id, me)
      on conflict (relationship_id, user_id) do update set left_at = null, joined_at = now(), own = false;
  else
    select relationship_id into own_space from public.relationship_members where user_id = me and left_at is null and own;
    select relationship_id into mine from public.relationship_members where user_id = me and left_at is null and not own;
    if exists (select 1 from public.relationship_members where relationship_id = mine and user_id <> me)
       or exists (select 1 from public.relationships where id in (mine, own_space) and closed) then
      raise exception 'already_connected';
    end if;
    -- I had only been in a space on my own: bring its contents along.
    update public.relationship_members set left_at = now() where user_id = me and relationship_id in (mine, own_space);
    insert into public.relationship_members (relationship_id, user_id) values (rel.id, me)
      on conflict (relationship_id, user_id) do update set left_at = null, joined_at = now(), own = false;
    if mine is not null then perform public.move_space(mine, rel.id, me); end if;
    if own_space is not null then perform public.move_space(own_space, rel.id, me); end if;
  end if;

  update public.partner_invitations set accepted_by = me, accepted_at = now() where id = invite.id;
  return rel.id;
end;
$$;
revoke execute on function public.join_space(text, text) from public, anon;
grant execute on function public.join_space(text, text) to authenticated;

-- Installed apps only know couples.
create or replace function public.accept_invitation(invite_code text) returns uuid
language sql security definer set search_path = '' as $$ select public.join_space(invite_code, 'couple') $$;

-- An invitation is always for the space that is shared, or the one that is getting ready to be.
do $$
declare
  before text := pg_get_functiondef('public.create_invitation()'::regprocedure);
  after text := replace(replace(before, 'where user_id = me and left_at is null;', 'where user_id = me and left_at is null and not own;'),
    'insert into public.relationships default values returning id into rel;
    insert into public.relationship_members (relationship_id, user_id) values (rel, me);', 'rel := public.open_space(''couple'');');
begin
  if after not like '%not own;%' or after not like '%open_space%' then raise exception 'create_invitation has changed'; end if;
  execute after;
end $$;

/* Leaves the space that is shared. Your own is left only when there is no other. */
create or replace function public.leave_relationship() returns void
language plpgsql security definer set search_path = '' as $$
declare
  rel uuid;
begin
  select relationship_id into rel from public.relationship_members
    where user_id = auth.uid() and left_at is null order by own limit 1;
  if rel is null then return; end if;

  perform 1 from public.relationships where id = rel for update;
  update public.relationship_members set left_at = now()
    where relationship_id = rel and user_id = auth.uid();
  delete from public.partner_invitations where relationship_id = rel and accepted_at is null;
  -- What they wrote about this partner doesn't go along to a next one.
  delete from public.partner_notes where user_id = auth.uid();

  if exists (select 1 from public.relationship_members where relationship_id = rel and left_at is null) then
    update public.relationships set closed = true where id = rel;
  else
    delete from public.relationships where id = rel; -- nobody is left to read it
  end if;
end;
$$;
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  perform public.leave_relationship(); -- the shared one
  perform public.leave_relationship(); -- and their own
  delete from auth.users where id = auth.uid();
end;
$$;

-- A locked note for the two of you goes into the space you share. Someone alone has nobody to share one with.
do $$
declare
  f constant regprocedure := (select oid from pg_proc where pronamespace = 'public'::regnamespace and proname = 'save_locked_note');
  before text := pg_get_functiondef(f);
  after text := replace(before, 'where user_id = me and left_at is null)', 'where user_id = me and left_at is null order by own limit 1)');
begin
  if after = before then raise exception 'save_locked_note has changed'; end if;
  execute after;
end $$;

/* What hangs on something else is in the same space: the steps of a to-do, what is on a list, what has to be done for an event. */
create function public.same_space() returns trigger
language plpgsql set search_path = '' as $$
declare
  rel uuid;
begin
  execute format('select relationship_id from public.%I where id = $1', tg_argv[0]) into rel using (to_jsonb(new) ->> tg_argv[1])::uuid;
  new.relationship_id := coalesce(rel, new.relationship_id);
  return new;
end;
$$;
create trigger same_space before insert on public.task_steps for each row execute function public.same_space('tasks', 'task_id');
create trigger same_space before insert on public.shopping_items for each row execute function public.same_space('shopping_lists', 'list_id');
create trigger same_space before insert on public.tasks for each row when (new.event_id is not null) execute function public.same_space('events', 'event_id');

-- What someone knows about their partner, such as a birthday and sizes. Nobody else ever reads it, so it also works before the partner joins.
create table public.partner_notes (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  birthday text not null default '' check (birthday = '' or birthday ~ '^([12][0-9]{3}|-)-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
  bio text not null default '' check (char_length(bio) <= 1000),
  job text not null default '' check (char_length(job) <= 1000),
  hobbies text not null default '' check (char_length(hobbies) <= 1000),
  loves text not null default '' check (char_length(loves) <= 1000),
  food text not null default '' check (char_length(food) <= 1000),
  avoid text not null default '' check (char_length(avoid) <= 1000),
  sizes text not null default '' check (char_length(sizes) <= 1000),
  wishes text not null default '' check (char_length(wishes) <= 1000)
);
alter table public.partner_notes enable row level security;
revoke all on public.partner_notes from anon, authenticated;
grant select, insert, update, delete on public.partner_notes to authenticated;
create policy "own" on public.partner_notes for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- What the lighter Claude costs, for when it is used.
create or replace view public.ai_cost_report with (security_invoker = true) as
  select day, feature, model, count(*) as calls,
    round(sum(input_tokens * p.input + output_tokens * p.output + cache_read_tokens * p.cache_read + cache_write_tokens * p.cache_write) / 1000000 + sum(searches) * 0.01, 4) as dollars
  from public.ai_costs left join (values ('claude-opus-5-6', 4.0, 20.0, 0.2, 5.0), ('claude-haiku-5-5', 0.1, 0.5, 0.01, 0.125)) as p (name, input, output, cache_read, cache_write) on p.name = model
  group by day, feature, model;
