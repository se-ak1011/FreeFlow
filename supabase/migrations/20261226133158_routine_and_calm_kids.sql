-- The kids' space grows with a child, stays calm, and lets them ask for things with pictures. A routine that the day is planned around.

alter table public.children
  -- 'little' can't read yet, 'reading' is starting to, 'older' reads and writes.
  add column age text not null default 'little' check (age in ('little', 'reading', 'older')),
  add column backdrop text not null default 'mist' check (char_length(backdrop) <= 20),
  -- Whether menus and games say things out loud.
  add column sounds boolean not null default false;
-- Which picture stands for it, for who can't read it.
alter table public.kid_jobs add column picture text check (char_length(picture) <= 30);
alter table public.kid_wishes add column picture text check (char_length(picture) <= 30);

-- What a child would like to do on a day. A parent says when, or not today.
create table public.kid_wants (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  child_id uuid not null,
  title text not null check (char_length(title) between 1 and 80),
  picture text check (char_length(picture) <= 30),
  day date not null,
  answer text check (answer in ('yes', 'no')),
  at time,
  created_at timestamptz not null default now(),
  foreign key (child_id, relationship_id) references public.children (id, relationship_id) on update cascade on delete cascade
);
create index on public.kid_wants (child_id, day);
create index on public.kid_wants (relationship_id, day);

-- What comes back on most days, such as meals and brushing teeth.
create table public.routine_items (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  picture text check (char_length(picture) <= 30),
  starts time not null,
  minutes int not null default 30 check (minutes between 5 and 720),
  -- Monday is 1 and Sunday 7.
  days int[] not null default '{1,2,3,4,5,6,7}' check (days <@ '{1,2,3,4,5,6,7}' and cardinality(days) between 1 and 7),
  -- Whether the kids get a heads-up, all of them or one.
  for_kids boolean not null default false,
  child_id uuid,
  created_at timestamptz not null default now(),
  foreign key (child_id, relationship_id) references public.children (id, relationship_id) on update cascade on delete cascade
);
create index on public.routine_items (relationship_id);
create index on public.routine_items (child_id);

-- What someone changed about one day: another time for something, or that it is done or can wait. `item_id` is of the routine or a task.
create table public.day_marks (
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  day date not null,
  item_id uuid not null,
  at time,
  state text check (state in ('done', 'skipped')),
  primary key (relationship_id, day, item_id)
);

do $$
declare t text;
begin
  foreach t in array array['kid_wants', 'routine_items', 'day_marks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "members manage" on public.%I for all to authenticated
      using (public.is_member(relationship_id)) with check (public.is_member(relationship_id))', t);
  end loop;
end $$;

-- A child's own tablet can ask, and take back what nobody answered yet.
create policy "own wants" on public.kid_wants for select to authenticated using (public.is_child(child_id));
create policy "ask for something" on public.kid_wants for insert to authenticated with check (public.is_child(child_id) and answer is null and at is null);
create policy "never mind" on public.kid_wants for delete to authenticated using (public.is_child(child_id) and answer is null);
create policy "never mind" on public.kid_wishes for delete to authenticated using (public.is_child(child_id) and cost is null and asked_at is null);
create policy "own routine" on public.routine_items for select to authenticated
  using (for_kids and (public.is_child(child_id) or (child_id is null and public.is_child_in(relationship_id))));
create policy "times of the day" on public.day_marks for select to authenticated using (public.is_child_in(relationship_id));

/* When the family is busy, without saying with what: a child's routine moves out of the way of it on their tablet too. */
create function public.busy_times(rel uuid) returns table (event_date date, end_date date, start_time time, end_time time, repeats text, repeats_until date)
language sql stable security definer set search_path = '' as $$
  select e.event_date, e.end_date, e.start_time, e.end_time, e.repeats, e.repeats_until from public.events e
  where e.relationship_id = rel and (public.is_member(rel) or public.is_child_in(rel))
    and e.start_time is not null and e.assigned_to is null
    and e.event_date <= current_date + 1 and (e.repeats <> 'once' or e.event_date >= current_date - 1);
$$;
revoke execute on function public.busy_times(uuid) from public, anon;
grant execute on function public.busy_times(uuid) to authenticated;

-- When two people connect, the routine and what the kids asked for move along into the joint space too.
do $$
declare
  before text := pg_get_functiondef('public.accept_invitation(text)'::regprocedure);
  after text := replace(before, '''kid_wishes''', '''kid_wishes'', ''kid_wants'', ''routine_items'', ''day_marks''');
begin
  if after = before then raise exception 'accept_invitation has changed'; end if;
  execute after;
end $$;
