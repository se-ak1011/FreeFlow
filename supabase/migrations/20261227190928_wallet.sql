-- The wallet: loyalty cards to show at a till, and numbers and documents behind the PIN of the locked notes.
--
-- The app reads what a card is called and until when it lasts, so that it can say in time that something runs out. The
-- number and photos of anything but a loyalty card are encrypted like locked notes, and only come out with the PIN.
-- Cards belong to one person, who can let the other one see them. Only the owner changes them.
create table public.wallet_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Who else sees it: whoever is in this space.
  relationship_id uuid references public.relationships (id) on delete set null,
  kind text not null check (kind in ('loyalty', 'health', 'id', 'other')),
  title text not null check (char_length(title) between 1 and 80),
  expires_on date,
  code text not null default '' check (char_length(code) <= 2000),
  code_type text not null default '' check (code_type in ('', 'aztec', 'ean13', 'ean8', 'qr', 'pdf417', 'upc_e', 'datamatrix', 'code39', 'code93', 'itf14', 'codabar', 'code128', 'upc_a')),
  sealed bytea,
  created_at timestamptz not null default now(),
  check (case when kind = 'loyalty' then sealed is null and code <> '' else sealed is not null and code = '' end)
);
create index on public.wallet_cards (user_id);
create index on public.wallet_cards (relationship_id);
create trigger no_children before insert on public.wallet_cards for each row execute function public.no_children();
alter table public.wallet_cards enable row level security;
revoke all on public.wallet_cards from anon, authenticated;
grant select (id, user_id, relationship_id, kind, title, expires_on, code, code_type), insert (kind, title, expires_on, code, code_type, relationship_id),
  update (title, expires_on, code, code_type, relationship_id), delete on public.wallet_cards to authenticated;
create policy "see" on public.wallet_cards for select to authenticated using (user_id = (select auth.uid()) or public.is_member(relationship_id));
-- Everything else goes through the functions below, which ask for the PIN.
create policy "add loyalty" on public.wallet_cards for insert to authenticated
  with check (user_id = (select auth.uid()) and kind = 'loyalty' and (relationship_id is null or public.is_member(relationship_id)));
create policy "change loyalty" on public.wallet_cards for update to authenticated using (user_id = (select auth.uid()) and kind = 'loyalty')
  with check (user_id = (select auth.uid()) and kind = 'loyalty' and (relationship_id is null or public.is_member(relationship_id)));
create policy "remove loyalty" on public.wallet_cards for delete to authenticated using (user_id = (select auth.uid()) and kind = 'loyalty');

create function public.open_wallet_card(pin text, card uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  refusal text := public.locked_refusal('pin', pin);
  inside jsonb;
begin
  if refusal is not null then return jsonb_build_object('error', refusal); end if;
  select extensions.pgp_sym_decrypt(c.sealed, (select decrypted_secret from vault.decrypted_secrets where name = 'locked_notes'))::jsonb into inside
    from public.wallet_cards c where c.id = card and c.sealed is not null and (c.user_id = auth.uid() or public.is_member(c.relationship_id));
  if inside is null then raise exception 'not_allowed'; end if;
  return jsonb_build_object('inside', inside);
end;
$$;

/* Without `card` it is a new one. `inside` has the number, notes and photos, all as text. */
create function public.save_wallet_card(pin text, card uuid, kind text, title text, expires_on date, shared boolean, inside jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  refusal text := public.locked_refusal('pin', pin);
  rel uuid := (select m.relationship_id from public.relationship_members m where m.user_id = me and m.left_at is null order by m.own limit 1);
  safe bytea;
begin
  if refusal is not null then return jsonb_build_object('error', refusal); end if;
  if save_wallet_card.kind = 'loyalty' or octet_length(inside::text) > 4000000 or jsonb_typeof(inside) <> 'object' or (shared and rel is null) then raise exception 'not_allowed'; end if;
  safe := extensions.pgp_sym_encrypt(inside::text, (select decrypted_secret from vault.decrypted_secrets where name = 'locked_notes'), 'cipher-algo=aes256');
  if card is null then
    insert into public.wallet_cards (user_id, relationship_id, kind, title, expires_on, sealed)
      values (me, case when shared then rel end, save_wallet_card.kind, save_wallet_card.title, save_wallet_card.expires_on, safe);
  else
    update public.wallet_cards c set relationship_id = case when shared then rel end, title = save_wallet_card.title, expires_on = save_wallet_card.expires_on, sealed = safe
      where c.id = card and c.user_id = me and c.sealed is not null;
    if not found then raise exception 'not_allowed'; end if;
  end if;
  return '{}';
end;
$$;

create function public.delete_wallet_card(pin text, card uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  refusal text := public.locked_refusal('pin', pin);
begin
  if refusal is not null then return jsonb_build_object('error', refusal); end if;
  delete from public.wallet_cards where id = card and user_id = auth.uid();
  return '{}';
end;
$$;
revoke execute on function public.open_wallet_card(text, uuid), public.save_wallet_card(text, uuid, text, text, date, boolean, jsonb), public.delete_wallet_card(text, uuid) from public, anon;
grant execute on function public.open_wallet_card(text, uuid), public.save_wallet_card(text, uuid, text, text, date, boolean, jsonb), public.delete_wallet_card(text, uuid) to authenticated;

-- When two people part, everyone's cards are their own again.
do $$
declare
  before text := pg_get_functiondef('public.leave_relationship()'::regprocedure);
  after text := replace(before, 'delete from public.partner_notes', 'update public.wallet_cards set relationship_id = null where relationship_id = rel;
  delete from public.partner_notes');
begin
  if before = after then raise exception 'leave_relationship has changed'; end if;
  execute after;
end $$;
