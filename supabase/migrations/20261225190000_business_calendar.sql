-- Business has a calendar of its own, apart from the one at home. Same fields as an event at home.
create table public.business_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  event_date date not null,
  start_time time,
  end_time time,
  end_date date,
  repeats text not null default 'once' check (repeats in ('once', 'weekly', 'monthly', 'yearly')),
  repeats_until date,
  place text not null default '' check (char_length(place) <= 300),
  created_at timestamptz not null default now(),
  check (end_time is null or (start_time is not null and end_time >= start_time)),
  check (end_date is null or end_date >= event_date),
  check (repeats_until is null or repeats_until >= event_date)
);
create index on public.business_events (business_id, event_date);
alter table public.business_events enable row level security;
revoke all on public.business_events from anon;
grant select, insert, update, delete on public.business_events to authenticated;
create policy "whoever can see the business" on public.business_events for all to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id))
  with check (exists (select 1 from public.businesses b where b.id = business_id));

-- Pages that someone arranged get the new card once. From then on it is theirs to move or take off.
update public.personal_settings set layouts = jsonb_set(layouts, '{business}', layouts -> 'business' || '[{"id": "calendar"}]')
  where jsonb_typeof(layouts -> 'business') = 'array' and not layouts -> 'business' @> '[{"id": "calendar"}]';
