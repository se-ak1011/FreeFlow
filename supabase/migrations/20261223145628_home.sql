-- OUR HOME: shared household management.
-- Assignees use a composite key so work can only be given to someone in the relationship.

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  assigned_to uuid,
  due_on date,
  completed_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (relationship_id, assigned_to)
    references public.relationship_members (relationship_id, user_id) on delete set null (assigned_to)
);
create index on public.tasks (relationship_id, completed_at, due_on);

create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, relationship_id)
);
create index on public.shopping_lists (relationship_id);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null,
  relationship_id uuid not null,
  name text not null check (char_length(name) between 1 and 200),
  quantity text not null default '' check (char_length(quantity) <= 60),
  purchased_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (list_id, relationship_id)
    references public.shopping_lists (id, relationship_id) on update cascade on delete cascade
);
create index on public.shopping_items (list_id);
create index on public.shopping_items (relationship_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  -- Household wall-clock time: "Dentist at 09:00" stays 09:00. No start_time means all day.
  event_date date not null,
  start_time time,
  end_time time,
  assigned_to uuid,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (relationship_id, assigned_to)
    references public.relationship_members (relationship_id, user_id) on delete set null (assigned_to),
  check (end_time is null or (start_time is not null and end_time >= start_time))
);
create index on public.events (relationship_id, event_date);

create table public.household_notes (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  kind text not null check (kind in ('note', 'info', 'reminder')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 10000),
  remind_on date,
  done_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'reminder' or remind_on is not null)
);
create index on public.household_notes (relationship_id, kind);
create trigger touch before update on public.household_notes for each row execute function public.touch_updated_at();

-- Everything here is fully shared between both partners.
do $$
declare t text;
begin
  foreach t in array array['tasks', 'shopping_lists', 'shopping_items', 'events', 'household_notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "members manage" on public.%I for all to authenticated
      using (public.is_member(relationship_id)) with check (public.is_member(relationship_id))', t);
  end loop;
end $$;
