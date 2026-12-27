-- What is in the fridge, the freezer and the cupboard, and how much of it is left. Both keep it.
create table public.fridge_items (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  -- Which drawing it has. The app knows them, and has one for anything it doesn't know.
  picture text not null default 'box' check (char_length(picture) <= 20),
  place text not null default 'shelf' check (place in ('freezer', 'shelf', 'drawer', 'door', 'cupboard')),
  -- In percent. At 0 only its outline is left, which says that it is missing.
  level smallint not null default 100 check (level between 0 and 100),
  -- How much there was before it was bought, for if someone ticked the wrong thing.
  level_before smallint check (level_before between 0 and 100),
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on public.fridge_items (relationship_id);
alter table public.fridge_items enable row level security;
revoke all on public.fridge_items from anon;
grant select, insert, update, delete on public.fridge_items to authenticated;
create policy "members manage" on public.fridge_items for all to authenticated
  using (public.is_member(relationship_id)) with check (public.is_member(relationship_id));

-- What is ticked off the shopping list is back in the fridge. As the one who ticks it, so their own rules decide.
create function public.fill_fridge() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.purchased_at is null and new.purchased_at is not null then
    update public.fridge_items set level_before = level, level = 100, changed_at = now()
      where relationship_id = new.relationship_id and lower(btrim(name)) = lower(btrim(new.name)) and level < 100;
  elsif old.purchased_at is not null and new.purchased_at is null then
    update public.fridge_items set level = level_before, level_before = null, changed_at = now()
      where relationship_id = new.relationship_id and lower(btrim(name)) = lower(btrim(new.name)) and level_before is not null;
  end if;
  return null;
end $$;
revoke all on function public.fill_fridge() from public, anon, authenticated;
create trigger fill_fridge after update of purchased_at on public.shopping_items for each row execute function public.fill_fridge();

-- When two people connect, what is in the fridge moves along into the joint space too.
do $$
declare
  before text := pg_get_functiondef('public.accept_invitation(text)'::regprocedure);
  after text := replace(before, '''meals''', '''meals'', ''fridge_items''');
begin
  if after = before then raise exception 'accept_invitation has changed'; end if;
  execute after;
end $$;

-- What was in the bank account, and on which day someone looked. The app works out the rest from what is planned.
alter table public.relationships
  add column balance numeric(12, 2),
  add column balance_on date,
  add check ((balance is null) = (balance_on is null));
grant update (balance, balance_on) on public.relationships to authenticated;
