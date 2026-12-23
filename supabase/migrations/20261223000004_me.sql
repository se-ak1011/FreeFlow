-- ME: private personal space. No relationship_id anywhere, and no policy that
-- mentions a partner: these rows are only ever visible to their owner.

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  entry_date date not null default current_date,
  title text not null default '' check (char_length(title) <= 200),
  body text not null check (char_length(body) between 1 and 20000),
  category text check (char_length(category) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.journal_entries (user_id, entry_date desc);
create trigger touch before update on public.journal_entries for each row execute function public.touch_updated_at();

create table public.reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('emotion', 'experience', 'thought', 'relationship', 'difficulty', 'goal')),
  body text not null check (char_length(body) between 1 and 10000),
  mood int check (mood between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.reflections (user_id, created_at desc);
create trigger touch before update on public.reflections for each row execute function public.touch_updated_at();

-- Written only by the personal-insight Edge Function.
create table public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  prompt text not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.ai_insights (user_id, created_at desc);

-- AI usage: counts requests for the daily limit. Deliberately holds no content.
create table public.ai_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  feature text not null,
  created_at timestamptz not null default now()
);
create index on public.ai_requests (user_id, created_at);

-- Atomically records a request, or returns false when the limit is reached.
create function public.claim_ai_request(for_user uuid, for_feature text, daily_limit int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(for_user::text, 0));
  if (select count(*) from public.ai_requests
      where user_id = for_user and created_at > now() - interval '24 hours') >= daily_limit then
    return false;
  end if;
  insert into public.ai_requests (user_id, feature) values (for_user, for_feature);
  return true;
end;
$$;

alter table public.journal_entries enable row level security;
alter table public.reflections enable row level security;
alter table public.ai_insights enable row level security;
alter table public.ai_requests enable row level security; -- no policies: service role only

grant select, insert, update, delete on public.journal_entries, public.reflections to authenticated;
grant select, delete on public.ai_insights to authenticated;

create policy "owner only" on public.journal_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner only" on public.reflections for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner reads" on public.ai_insights for select to authenticated using (user_id = (select auth.uid()));
create policy "owner deletes" on public.ai_insights for delete to authenticated using (user_id = (select auth.uid()));

grant execute on function public.claim_ai_request(uuid, text, int) to service_role;
