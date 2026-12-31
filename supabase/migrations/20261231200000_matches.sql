-- Games for two, each on their own phone. A game is the list of its moves: both phones play it through and see the same.
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  game text not null check (game ~ '^[a-z]{2,20}$'),
  -- Who makes the first move, and who the second.
  first uuid not null references public.profiles (id) on delete cascade,
  second uuid not null references public.profiles (id) on delete cascade,
  moves integer[] not null default '{}' check (cardinality(moves) <= 600),
  -- How many there are, so that a move from a phone that has missed one doesn't go through.
  count integer generated always as (cardinality(moves)) stored,
  -- 0 is `first`, 1 is `second`, 2 is nobody.
  winner smallint check (winner between 0 and 2),
  created_at timestamptz not null default now(),
  check (first <> second)
);
create index on public.matches (relationship_id, game, created_at);
create index on public.matches (first);
create index on public.matches (second);
-- One of each game at a time, also when both start one at the same moment.
create unique index one_going on public.matches (relationship_id, game, least(first, second), greatest(first, second)) where winner is null;
alter table public.matches enable row level security;
revoke all on public.matches from anon, authenticated;
grant select, insert (relationship_id, game, first, second), update (moves, winner) on public.matches to authenticated;
create policy "players see" on public.matches for select to authenticated
  using (public.is_member(relationship_id) and (select auth.uid()) in (first, second));
create policy "players start" on public.matches for insert to authenticated
  with check (public.is_member(relationship_id) and (select auth.uid()) in (first, second)
    and exists (select from public.relationship_members m where m.relationship_id = matches.relationship_id and m.left_at is null
      and m.user_id = case when first = (select auth.uid()) then second else first end));
-- What is over stays as it was.
create policy "players move" on public.matches for update to authenticated
  using (public.is_member(relationship_id) and (select auth.uid()) in (first, second) and winner is null)
  with check (public.is_member(relationship_id) and (select auth.uid()) in (first, second));
