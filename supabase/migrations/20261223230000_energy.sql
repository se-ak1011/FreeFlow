-- Pacing for people whose energy is limited. All of it is private, except a tag someone can put on for their partner.
alter table public.personal_settings add column energy boolean not null default false;

create table public.energy_days (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  level smallint check (level between 1 and 4),
  -- How much effort the day holds. The app suggests one for each level.
  budget smallint check (budget between 0 and 20),
  symptoms text[] not null default '{}' check (cardinality(symptoms) <= 20 and pg_column_size(symptoms) < 1000),
  -- Whether Home folds up on a day with little energy.
  quiet boolean not null default true,
  primary key (user_id, day)
);

create table public.energy_plan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  title text not null check (char_length(title) between 1 and 200),
  effort smallint not null default 2 check (effort between 1 and 3),
  -- What it stands for, if it is on a list already. The effort stays spent when that is deleted.
  task_id uuid references public.tasks (id) on delete set null,
  business_task_id uuid references public.business_tasks (id) on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.energy_plan (user_id, day);
create index on public.energy_plan (task_id);
create index on public.energy_plan (business_task_id);

do $$
declare t text;
begin
  foreach t in array array['energy_days', 'energy_plan'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "own" on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- The tag: the only thing about someone's energy that their partner can read, for as long as it is on.
create table public.energy_tags (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('low', 'flare')),
  message text not null default '' check (char_length(message) <= 300),
  -- Last day it shows.
  until date not null
);
alter table public.energy_tags enable row level security;
grant select, insert, update, delete on public.energy_tags to authenticated;
create policy "own, or your partner's" on public.energy_tags for select to authenticated
  using (user_id = (select auth.uid()) or public.is_partner(user_id));
create policy "add own" on public.energy_tags for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own" on public.energy_tags for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "take off own" on public.energy_tags for delete to authenticated using (user_id = (select auth.uid()));
