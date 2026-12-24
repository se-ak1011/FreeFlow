-- Tasks that end with a story, voice notes, places in the calendar, what is new, and a space for the kids.

-- Tasks: who did it, what came of it and how much that matters to the other one. -------------------
alter table public.tasks
  -- Nobody means: both of us.
  add column completed_by uuid,
  add column outcome text not null default '' check (char_length(outcome) <= 4000),
  add column urgency text check (urgency in ('green', 'orange', 'red')),
  -- When that was told, which may be later than the task itself.
  add column outcome_at timestamptz,
  add column voice_path text check (char_length(voice_path) <= 200),
  add column outcome_voice_path text check (char_length(outcome_voice_path) <= 200),
  add foreign key (relationship_id, completed_by)
    references public.relationship_members (relationship_id, user_id) on delete set null (completed_by);

-- An address, for the way there.
alter table public.events add column place text not null default '' check (char_length(place) <= 300);

-- What has been said out loud, next to the words of it. ----------------------------------------------
alter table public.events add column voice_path text check (char_length(voice_path) <= 200);
alter table public.household_notes add column voice_path text check (char_length(voice_path) <= 200);
alter table public.journal_entries add column voice_path text check (char_length(voice_path) <= 200);
alter table public.quick_notes add column voice_path text check (char_length(voice_path) <= 200);
grant insert (voice_path), update (voice_path) on public.quick_notes to authenticated;

-- The kids: profiles without a login, filled by both parents. ------------------------------------------
create table public.children (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  animal text not null default 'fox' check (char_length(animal) <= 20),
  created_at timestamptz not null default now(),
  unique (id, relationship_id)
);
create index on public.children (relationship_id);

-- Videos and photos the parents picked. Every child of the family sees the same ones.
create table public.kid_items (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  kind text not null check (kind in ('video', 'photo')),
  title text not null default '' check (char_length(title) <= 80),
  path text not null check (char_length(path) <= 200),
  created_at timestamptz not null default now()
);
create index on public.kid_items (relationship_id, created_at desc);

create table public.kid_progress (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null,
  relationship_id uuid not null,
  activity text not null check (activity in ('coins', 'colouring', 'video')),
  detail text not null default '' check (char_length(detail) <= 80),
  -- Of the coin game: how many went right the first time, out of how many.
  score int check (score between 0 and 100),
  total int check (total between 1 and 100),
  created_at timestamptz not null default now(),
  foreign key (child_id, relationship_id) references public.children (id, relationship_id) on update cascade on delete cascade
);
create index on public.kid_progress (child_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['children', 'kid_items', 'kid_progress'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "members manage" on public.%I for all to authenticated
      using (public.is_member(relationship_id)) with check (public.is_member(relationship_id))', t);
  end loop;
end $$;

-- What each person has already looked at. Private: nobody is told that you read something. ---------------
create table public.seen (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  item_id uuid not null,
  seen_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.seen enable row level security;
grant select, insert, update, delete on public.seen to authenticated;
create policy "own" on public.seen for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Files -------------------------------------------------------------------------------------------------
-- They are at <who added it>/<file>. Whoever can see the row that mentions a file can open it, so sharing a
-- note, taking it back and joining a partner all work without moving files.
create function public.can_open_file(bucket text, file text) returns boolean
language sql stable set search_path = '' as $$
  select case bucket
    when 'voice' then
      exists (select 1 from public.quick_notes where voice_path = file)
      or exists (select 1 from public.tasks where voice_path = file or outcome_voice_path = file)
      or exists (select 1 from public.events where voice_path = file)
      or exists (select 1 from public.household_notes where voice_path = file)
      or exists (select 1 from public.journal_entries where voice_path = file)
    when 'kids' then exists (select 1 from public.kid_items where path = file)
    else false end;
$$;
revoke execute on function public.can_open_file(text, text) from public, anon;
grant execute on function public.can_open_file(text, text) to authenticated;
create index on public.quick_notes (voice_path) where voice_path is not null;
create index on public.tasks (voice_path) where voice_path is not null;
create index on public.tasks (outcome_voice_path) where outcome_voice_path is not null;
create index on public.events (voice_path) where voice_path is not null;
create index on public.household_notes (voice_path) where voice_path is not null;
create index on public.journal_entries (voice_path) where voice_path is not null;
create index on public.kid_items (path);

-- Otherwise someone could open a file of their partner's by naming it in a row of their own.
create function public.own_file_only() returns trigger
language plpgsql set search_path = '' as $$
declare
  field text;
  file text;
begin
  foreach field in array tg_argv loop
    file := to_jsonb(new) ->> field;
    if file is not null and auth.uid() is not null and file not like auth.uid()::text || '/%'
       and (tg_op = 'INSERT' or file is distinct from to_jsonb(old) ->> field) then
      raise exception 'not_your_file';
    end if;
  end loop;
  return new;
end;
$$;
create trigger own_file before insert or update on public.quick_notes for each row execute function public.own_file_only('voice_path');
create trigger own_file before insert or update on public.tasks for each row execute function public.own_file_only('voice_path', 'outcome_voice_path');
create trigger own_file before insert or update on public.events for each row execute function public.own_file_only('voice_path');
create trigger own_file before insert or update on public.household_notes for each row execute function public.own_file_only('voice_path');
create trigger own_file before insert or update on public.journal_entries for each row execute function public.own_file_only('voice_path');
create trigger own_file before insert or update on public.kid_items for each row execute function public.own_file_only('path');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('voice', 'voice', false, 15728640, array['audio/*']),
  ('kids', 'kids', false, 52428800, array['image/jpeg', 'video/*']);
create policy "open files of rows you can see" on storage.objects for select to authenticated
  using (bucket_id in ('voice', 'kids') and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_open_file(bucket_id, name)));
create policy "add files of your own" on storage.objects for insert to authenticated
  with check (bucket_id in ('voice', 'kids') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "remove files of rows you can see" on storage.objects for delete to authenticated
  using (bucket_id in ('voice', 'kids') and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_open_file(bucket_id, name)));

-- As before. The kids and what is there for them now move along into the joint space too.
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
                             'money_items', 'money_pots', 'money_steps', 'businesses',
                             'children', 'kid_items'] loop
      execute format('update public.%I set relationship_id = $1 where relationship_id = $2', t) using rel.id, mine;
    end loop;
    delete from public.relationships where id = mine;
  end if;

  update public.partner_invitations set accepted_by = me, accepted_at = now() where id = invite.id;
  return rel.id;
end;
$$;
