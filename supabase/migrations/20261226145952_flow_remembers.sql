-- What someone wants Flow to remember about them and their life. Only theirs: a partner never sees it.
create table public.flow_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index on public.flow_memory (user_id, created_at);
alter table public.flow_memory enable row level security;
revoke all on public.flow_memory from anon, authenticated;
grant select, delete, insert (body), update (body) on public.flow_memory to authenticated;
create policy "own" on public.flow_memory for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
