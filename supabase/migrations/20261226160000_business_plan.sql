-- The plan of a business, one row for each part, and what was found out about it, which has no part.
create table public.business_pages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  part text check (part in ('idea', 'customers', 'offer', 'others', 'reach', 'money', 'steps')),
  title text not null default '' check (char_length(title) <= 200),
  body text not null check (char_length(body) between 1 and 10000),
  -- Pages on the internet it came from: [{"title": "…", "url": "https://…"}]
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array' and char_length(sources::text) <= 12000),
  created_at timestamptz not null default now(),
  unique (business_id, part)
);
alter table public.business_pages enable row level security;
revoke all on public.business_pages from anon, authenticated;
grant select, delete, insert (business_id, part, title, body, sources), update (title, body, sources) on public.business_pages to authenticated;

-- As everything in a business: both see it, whose it is changes it.
create policy "whoever can see the business" on public.business_pages for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id));
create policy "whose business it is adds" on public.business_pages for insert to authenticated with check (public.is_my_business(business_id::text));
create policy "whose business it is changes" on public.business_pages for update to authenticated
  using (public.is_my_business(business_id::text)) with check (public.is_my_business(business_id::text));
create policy "whose business it is removes" on public.business_pages for delete to authenticated using (public.is_my_business(business_id::text));

-- Pages that someone arranged get the new card once. From then on it is theirs to move or take off.
update public.personal_settings set layouts = jsonb_set(layouts, '{business}', layouts -> 'business' || '[{"id": "plan"}]')
  where jsonb_typeof(layouts -> 'business') = 'array' and not layouts -> 'business' @> '[{"id": "plan"}]';
