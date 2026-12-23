-- Quick notes: jotted down from anywhere, for yourself or for both of you.

-- A note is either private (owner_id) or shared (relationship_id), never both, so there is no
-- flag that could disagree with who can read it.
create table public.quick_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  relationship_id uuid references public.relationships (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(owner_id, relationship_id) = 1)
);
create index on public.quick_notes (owner_id, created_at desc);
create index on public.quick_notes (relationship_id, created_at desc);

alter table public.quick_notes enable row level security;
grant select, delete, insert (owner_id, relationship_id, body), update (owner_id, relationship_id, body)
  on public.quick_notes to authenticated;
create policy "own, or shared with members" on public.quick_notes for all to authenticated
  using (owner_id = (select auth.uid()) or public.is_member(relationship_id))
  with check (owner_id = (select auth.uid()) or public.is_member(relationship_id));

-- As before, and shared quick notes now also move along into the joint space.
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
    foreach t in array array['tasks', 'shopping_lists', 'events', 'household_notes',
                             'goals', 'conversations', 'check_ins', 'interpretations', 'quick_notes'] loop
      execute format('update public.%I set relationship_id = $1 where relationship_id = $2', t) using rel.id, mine;
    end loop;
    delete from public.relationships where id = mine;
  end if;

  update public.partner_invitations set accepted_by = me, accepted_at = now() where id = invite.id;
  return rel.id;
end;
$$;
