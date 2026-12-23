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
