-- A calendar with tags in colours, events that repeat or take several days, and money plans for later.

create table public.event_tags (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  -- Name of a colour the app knows.
  color text not null check (char_length(color) <= 20),
  created_at timestamptz not null default now(),
  unique (id, relationship_id)
);
create index on public.event_tags (relationship_id);

alter table public.events
  add column tag_id uuid,
  -- Last day of something that takes several days.
  add column end_date date check (end_date >= event_date),
  add column repeats text not null default 'once' check (repeats in ('once', 'weekly', 'monthly', 'yearly')),
  -- Last day it can still start again.
  add column repeats_until date check (repeats_until >= event_date),
  add foreign key (tag_id, relationship_id)
    references public.event_tags (id, relationship_id) on update cascade on delete set null (tag_id);
create index on public.events (tag_id);

-- What the two of you have or owe, what goes into it each month, and what it should become.
create table public.money_pots (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  kind text not null check (char_length(kind) <= 30),
  title text not null check (char_length(title) between 1 and 100),
  -- For a debt: what is still owed.
  balance numeric(14, 2) not null default 0 check (balance >= 0),
  monthly numeric(12, 2) not null default 0 check (monthly >= 0),
  -- Expected growth, or interest on a debt, in percent a year.
  growth numeric(4, 1) not null default 0 check (growth between 0 and 60),
  target numeric(14, 2) check (target > 0),
  target_on date,
  -- Null when it belongs to both.
  owner_id uuid,
  created_at timestamptz not null default now(),
  foreign key (relationship_id, owner_id)
    references public.relationship_members (relationship_id, user_id) on delete set null (owner_id)
);
create index on public.money_pots (relationship_id);

-- Steps of the family checklist that are done, such as making a will. The app knows the steps.
create table public.money_steps (
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  step text not null check (char_length(step) <= 30),
  primary key (relationship_id, step)
);

do $$
declare t text;
begin
  foreach t in array array['event_tags', 'money_pots', 'money_steps'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "members manage" on public.%I for all to authenticated
      using (public.is_member(relationship_id)) with check (public.is_member(relationship_id))', t);
  end loop;
end $$;

-- As before, but it also brings along tags (before events, which follow their tag) and money plans.
create or replace function public.accept_invitation(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  invite public.partner_invitations;
  rel public.relationships;
  mine uuid;
  returning_member boolean;
  t text;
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
  returning_member := exists (
    select 1 from public.relationship_members where relationship_id = rel.id and user_id = me);
  if rel.closed and not returning_member then raise exception 'relationship_closed'; end if;

  select relationship_id into mine from public.relationship_members
    where user_id = me and left_at is null;
  if mine is not null then
    if exists (select 1 from public.relationship_members where relationship_id = mine and user_id <> me)
       or (select closed from public.relationships where id = mine) then
      raise exception 'already_connected';
    end if;
    -- I had only been preparing a space on my own: bring its contents along.
    delete from public.relationship_members where relationship_id = mine and user_id = me;
  end if;

  insert into public.relationship_members (relationship_id, user_id) values (rel.id, me)
    on conflict (relationship_id, user_id) do update set left_at = null, joined_at = now();

  if mine is not null then
    foreach t in array array['tasks', 'shopping_lists', 'event_tags', 'events', 'household_notes',
                             'goals', 'conversations', 'check_ins', 'interpretations', 'quick_notes',
                             'money_items', 'money_pots', 'money_steps', 'businesses'] loop
      execute format('update public.%I set relationship_id = $1 where relationship_id = $2', t) using rel.id, mine;
    end loop;
    delete from public.relationships where id = mine;
  end if;

  update public.partner_invitations set accepted_by = me, accepted_at = now() where id = invite.id;
  return rel.id;
end;
$$;
