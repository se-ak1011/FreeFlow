-- Things the two of you would like to buy, in the order you want them. The app works out when each can be afforded.
create table public.wishes (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  price numeric(12, 2) not null check (price > 0),
  note text not null default '' check (char_length(note) <= 500),
  -- Null when it is for both.
  for_id uuid,
  -- The money page it is on. What is for now comes before what is for later.
  horizon text not null default 'present' check (horizon in ('present', 'future', 'generations')),
  -- Lowest first, within its page.
  place int not null default 0,
  bought_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (relationship_id, for_id)
    references public.relationship_members (relationship_id, user_id) on delete set null (for_id)
);
create index on public.wishes (relationship_id);
alter table public.wishes enable row level security;
revoke all on public.wishes from anon;
grant select, insert, update, delete on public.wishes to authenticated;
create policy "members manage" on public.wishes for all to authenticated
  using (public.is_member(relationship_id)) with check (public.is_member(relationship_id));

-- What there is for wishes: put aside on a day, and what is added each month since. Without a monthly amount it is what is left over.
alter table public.relationships
  add column wish_monthly numeric(12, 2) check (wish_monthly >= 0),
  add column wish_saved numeric(12, 2) not null default 0 check (wish_saved >= 0),
  add column wish_saved_on date;
grant update (wish_monthly, wish_saved, wish_saved_on) on public.relationships to authenticated;

-- Bought: takes the price out of what was put aside, all or nothing. It isn't a cost of this month, because it was saved up for.
create function public.buy_wish(wish uuid, aside numeric, aside_on date) returns void
language plpgsql set search_path = '' as $$
declare
  bought public.wishes;
begin
  update public.wishes set bought_at = now() where id = wish and bought_at is null returning * into bought;
  if bought.id is null then return; end if;
  update public.relationships set wish_saved = greatest(0, aside - bought.price), wish_saved_on = aside_on where id = bought.relationship_id;
end;
$$;
revoke execute on function public.buy_wish(uuid, numeric, date) from public, anon;
grant execute on function public.buy_wish(uuid, numeric, date) to authenticated;

-- As before. Wishes and what is there for the kids now move along into the joint space too.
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
                             'money_items', 'money_pots', 'money_steps', 'wishes', 'businesses',
                             'children', 'kid_items'] loop
      execute format('update public.%I set relationship_id = $1 where relationship_id = $2', t) using rel.id, mine;
    end loop;
    delete from public.relationships where id = mine;
  end if;

  update public.partner_invitations set accepted_by = me, accepted_at = now() where id = invite.id;
  return rel.id;
end;
$$;
