-- Accounts and partner connection.
--
-- Two rules shape the whole schema:
--   1. Shared rows carry a relationship_id and are open to its active members.
--   2. Private rows carry a user_id and are open to that user only.

-- Nothing is reachable by default; each table grants what the app needs.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
-- Postgres grants EXECUTE to PUBLIC globally, which only a schema-less revoke removes.
alter default privileges revoke execute on functions from public;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.relationships (
  id uuid primary key default gen_random_uuid(),
  check_in_every_days int not null default 7 check (check_in_every_days between 1 and 90),
  -- Set once a partner has left. A closed relationship only readmits people who
  -- were already part of it, so a new partner can never read an old one's history.
  closed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.relationship_members (
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (relationship_id, user_id)
);
-- One active relationship per person.
create unique index one_active_relationship on public.relationship_members (user_id) where left_at is null;

create table public.partner_invitations (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  code text not null unique,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz
);
create index on public.partner_invitations (relationship_id);

-- Helpers are SECURITY DEFINER so policies can consult membership without recursing.
create function public.is_member(rel uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.relationship_members m
    where m.relationship_id = rel and m.user_id = auth.uid() and m.left_at is null
  );
$$;

create function public.is_partner(other uuid) returns boolean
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

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Me'), 60));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Invitations -----------------------------------------------------------------

create function public.create_invitation() returns public.partner_invitations
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  rel uuid;
  invite public.partner_invitations;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 unambiguous characters
  bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  new_code text := '';
  i int;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  select relationship_id into rel from public.relationship_members
    where user_id = me and left_at is null;
  if rel is null then
    insert into public.relationships default values returning id into rel;
    insert into public.relationship_members (relationship_id, user_id) values (rel, me);
  end if;

  perform 1 from public.relationships where id = rel for update;
  if (select count(*) from public.relationship_members where relationship_id = rel and left_at is null) >= 2 then
    raise exception 'already_connected';
  end if;

  delete from public.partner_invitations where relationship_id = rel and accepted_at is null;

  -- Bytes 6 and 8 of a v4 uuid hold version bits, so they are skipped.
  foreach i in array array[0, 1, 2, 3, 4, 5, 9, 10] loop
    new_code := new_code || substr(alphabet, get_byte(bytes, i) % 32 + 1, 1);
  end loop;

  insert into public.partner_invitations (relationship_id, code, created_by)
    values (rel, new_code, me) returning * into invite;
  return invite;
end;
$$;

create function public.accept_invitation(invite_code text) returns uuid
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
                             'goals', 'conversations', 'check_ins', 'interpretations'] loop
      execute format('update public.%I set relationship_id = $1 where relationship_id = $2', t) using rel.id, mine;
    end loop;
    delete from public.relationships where id = mine;
  end if;

  update public.partner_invitations set accepted_by = me, accepted_at = now() where id = invite.id;
  return rel.id;
end;
$$;

create function public.leave_relationship() returns void
language plpgsql security definer set search_path = '' as $$
declare
  rel uuid;
begin
  select relationship_id into rel from public.relationship_members
    where user_id = auth.uid() and left_at is null;
  if rel is null then return; end if;

  perform 1 from public.relationships where id = rel for update;
  update public.relationship_members set left_at = now()
    where relationship_id = rel and user_id = auth.uid();
  delete from public.partner_invitations where relationship_id = rel and accepted_at is null;

  if exists (select 1 from public.relationship_members where relationship_id = rel and left_at is null) then
    update public.relationships set closed = true where id = rel;
  else
    delete from public.relationships where id = rel; -- nobody is left to read it
  end if;
end;
$$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  perform public.leave_relationship();
  delete from auth.users where id = auth.uid();
end;
$$;

-- Access ----------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.relationships enable row level security;
alter table public.relationship_members enable row level security;
alter table public.partner_invitations enable row level security;

grant select on public.profiles, public.relationships, public.relationship_members, public.partner_invitations to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant update (check_in_every_days) on public.relationships to authenticated;

create policy "read self and partner" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_partner(id));
create policy "update self" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "members read" on public.relationships for select to authenticated using (public.is_member(id));
create policy "members update" on public.relationships for update to authenticated
  using (public.is_member(id)) with check (public.is_member(id));
create policy "members read" on public.relationship_members for select to authenticated using (public.is_member(relationship_id));
create policy "members read" on public.partner_invitations for select to authenticated using (public.is_member(relationship_id));

grant execute on function public.is_member(uuid), public.is_partner(uuid), public.create_invitation(),
  public.accept_invitation(text), public.leave_relationship(), public.delete_my_account() to authenticated;
