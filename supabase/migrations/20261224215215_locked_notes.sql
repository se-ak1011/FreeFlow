-- Locked notes: passwords, codes and numbers behind a PIN.
--
-- The app can't read these tables at all. Everything goes through the functions below, which ask for the PIN each time
-- and count wrong ones. What is in a note is encrypted with a key that Supabase Vault keeps outside the database, so a
-- copy of the database doesn't hold any readable password either.

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'locked_notes', 'Encrypts what is in locked notes');

create table public.locked_notes (
  id uuid primary key default gen_random_uuid(),
  -- Private or shared, never both, as with quick notes.
  owner_id uuid references public.profiles (id) on delete cascade,
  relationship_id uuid references public.relationships (id) on delete cascade,
  sealed bytea not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(owner_id, relationship_id) = 1)
);
create index on public.locked_notes (owner_id);
create index on public.locked_notes (relationship_id);
create trigger touch before update on public.locked_notes for each row execute function public.touch_updated_at();

-- Everyone has a PIN of their own. Wrong tries count for the PIN and for the password that replaces a forgotten one.
create table public.locked_tries (
  user_id uuid not null references public.profiles (id) on delete cascade,
  what text not null check (what in ('pin', 'password')),
  pin_hash text,
  wrong int not null default 0,
  blocked_until timestamptz,
  primary key (user_id, what)
);
create trigger no_children before insert on public.locked_tries for each row execute function public.no_children();

alter table public.locked_notes enable row level security; -- no policies: only through the functions below
alter table public.locked_tries enable row level security;
revoke all on public.locked_notes, public.locked_tries from anon, authenticated;

/* What is wrong with a PIN or password, or nothing. It answers instead of failing, because failing would undo the counting. */
create function public.locked_refusal(which text, given text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  t public.locked_tries;
  expected text;
begin
  if me is null then return 'not_authenticated'; end if;
  insert into public.locked_tries (user_id, what) values (me, which) on conflict do nothing;
  -- One try at a time, so nobody gets more by trying in parallel.
  select * into t from public.locked_tries where user_id = me and what = which for update;
  if t.blocked_until > now() then return 'too_many_tries'; end if;
  expected := case which when 'pin' then t.pin_hash else (select nullif(encrypted_password, '') from auth.users where id = me) end;
  if which = 'pin' and expected is null then return 'no_pin'; end if;
  if coalesce(extensions.crypt(given, expected) = expected, false) then
    update public.locked_tries set wrong = 0, blocked_until = null where user_id = me and what = which;
    return null;
  end if;
  -- Every fifth wrong try means waiting: 15 minutes, an hour, four hours, and a day from then on.
  update public.locked_tries set wrong = wrong + 1,
    blocked_until = case when (wrong + 1) % 5 = 0 then now() + least(interval '1 day', interval '15 minutes' * power(4, least((wrong + 1) / 5 - 1, 4))) end
    where user_id = me and what = which;
  return 'wrong_' || which;
end;
$$;

create function public.has_locked_pin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.locked_tries where user_id = auth.uid() and what = 'pin' and pin_hash is not null);
$$;

/* For the functions below, after they checked the PIN: a list of what this person may see. */
create function public.unsealed_notes() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(extensions.pgp_sym_decrypt(n.sealed, k.decrypted_secret)::jsonb
      || jsonb_build_object('id', n.id, 'shared', n.owner_id is null, 'mine', n.created_by is not distinct from auth.uid())), '[]')
  from public.locked_notes n
  cross join (select decrypted_secret from vault.decrypted_secrets where name = 'locked_notes') k
  where n.owner_id = auth.uid() or public.is_member(n.relationship_id);
$$;

create function public.open_locked_notes(pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  refusal text := public.locked_refusal('pin', pin);
begin
  if refusal is not null then return jsonb_build_object('error', refusal); end if;
  return jsonb_build_object('notes', public.unsealed_notes());
end;
$$;

/* The first PIN, or a new one after forgetting it. The password shows that it isn't just someone who picked up the phone. */
create function public.set_locked_pin(password text, pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  refusal text;
begin
  if pin !~ '^[0-9]{4}$' then raise exception 'invalid_pin'; end if;
  refusal := public.locked_refusal('password', password);
  if refusal is not null then return jsonb_build_object('error', refusal); end if;
  insert into public.locked_tries (user_id, what, pin_hash) values (auth.uid(), 'pin', extensions.crypt(pin, extensions.gen_salt('bf', 10)))
    on conflict (user_id, what) do update set pin_hash = excluded.pin_hash, wrong = 0, blocked_until = null;
  return jsonb_build_object('notes', public.unsealed_notes());
end;
$$;

/* Without `note` it is a new one. */
create function public.save_locked_note(pin text, note uuid, title text, body text, shared boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  refusal text := public.locked_refusal('pin', pin);
  rel uuid := (select relationship_id from public.relationship_members where user_id = me and left_at is null);
  old public.locked_notes;
  safe bytea;
begin
  if refusal is not null then return jsonb_build_object('error', refusal); end if;
  if char_length(title) not between 1 and 200 or char_length(body) > 10000 or (shared and rel is null) then raise exception 'not_allowed'; end if;
  safe := extensions.pgp_sym_encrypt(jsonb_build_object('title', title, 'body', body)::text,
    (select decrypted_secret from vault.decrypted_secrets where name = 'locked_notes'), 'cipher-algo=aes256');
  if note is null then
    insert into public.locked_notes (owner_id, relationship_id, sealed, created_by)
      values (case when not shared then me end, case when shared then rel end, safe, me);
  else
    select * into old from public.locked_notes where id = note and (owner_id = me or public.is_member(relationship_id)) for update;
    -- Only whoever wrote a shared note can make it private.
    if old.id is null or (old.owner_id is null and not shared and old.created_by is distinct from me) then raise exception 'not_allowed'; end if;
    update public.locked_notes set sealed = safe, owner_id = case when not shared then me end, relationship_id = case when shared then rel end where id = note;
  end if;
  return jsonb_build_object('notes', public.unsealed_notes());
end;
$$;

create function public.delete_locked_note(pin text, note uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  refusal text := public.locked_refusal('pin', pin);
begin
  if refusal is not null then return jsonb_build_object('error', refusal); end if;
  delete from public.locked_notes where id = note and (owner_id = auth.uid() or public.is_member(relationship_id));
  return jsonb_build_object('notes', public.unsealed_notes());
end;
$$;

revoke execute on function public.locked_refusal(text, text), public.unsealed_notes(), public.has_locked_pin(), public.open_locked_notes(text), public.set_locked_pin(text, text),
  public.save_locked_note(text, uuid, text, text, boolean), public.delete_locked_note(text, uuid) from public, anon, authenticated;
grant execute on function public.has_locked_pin(), public.open_locked_notes(text), public.set_locked_pin(text, text),
  public.save_locked_note(text, uuid, text, text, boolean), public.delete_locked_note(text, uuid) to authenticated;

-- Shared ones move along when someone who prepared a space joins their partner.
do $$
declare
  before text := pg_get_functiondef('public.accept_invitation(text)'::regprocedure);
  after text := replace(before, '''quick_notes'',', '''quick_notes'', ''locked_notes'',');
begin
  if before = after then raise exception 'accept_invitation has changed'; end if;
  execute after;
end $$;

-- "Good to know" is gone: what was in there becomes a shared quick note. Reminders stay.
insert into public.quick_notes (relationship_id, body, created_by, created_at, voice_path)
  select relationship_id, left(concat_ws(E'\n', title, nullif(body, '')), 4000), created_by, created_at, voice_path
  from public.household_notes where kind <> 'reminder' and char_length(title) + char_length(body) < 4000;
delete from public.household_notes where kind <> 'reminder' and char_length(title) + char_length(body) < 4000;
