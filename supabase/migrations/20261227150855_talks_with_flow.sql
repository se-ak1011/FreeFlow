-- Talks with Flow, to go on with later. Only theirs: a partner never sees them.
create table public.flow_talks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- What it is with: Flow about anything, the consultant of a business, or a savings target (none: which comes first).
  kind text not null check (kind in ('flow', 'business', 'target')),
  business_id uuid references public.businesses (id) on delete cascade,
  pot_id uuid references public.money_pots (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  turns jsonb not null default '[]' check (jsonb_typeof(turns) = 'array' and octet_length(turns::text) <= 3000000),
  -- The question that waits for an answer: {id, text, at, keep, error}.
  asked jsonb check (octet_length(asked::text) <= 3000000),
  -- What Flow said to it, put here by the server, so that it is there even if the app was closed: {id, said} or {id, error}. The app turns it into a turn.
  answer jsonb check (octet_length(answer::text) <= 1000000),
  said_at timestamptz not null default now(),
  check ((kind = 'business') = (business_id is not null)),
  check (kind = 'target' or pot_id is null)
);
create index on public.flow_talks (user_id, kind, said_at desc);
create index on public.flow_talks (business_id);
create index on public.flow_talks (pot_id);
alter table public.flow_talks enable row level security;
revoke all on public.flow_talks from anon, authenticated;
grant select, delete, insert (id, kind, business_id, pot_id, title, turns, asked, answer, said_at), update (turns, asked, answer, said_at) on public.flow_talks to authenticated;
create policy "own" on public.flow_talks for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
