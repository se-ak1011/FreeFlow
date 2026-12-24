-- A logo and photos for each business, letters for the kids' space, and a sign between the phones of a couple that something changed.

-- They are stored with the receipts, in the folder of the business, so whoever sees the business sees them. A logo can be see-through.
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png'] where id = 'receipts';

alter table public.businesses
  add column logo_path text check (logo_path like id::text || '/%'),
  -- For a white logo without a background of its own.
  add column logo_dark boolean not null default false;
grant insert (logo_path, logo_dark), update (logo_path, logo_dark) on public.businesses to authenticated;

create table public.business_photos (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  path text not null,
  caption text not null default '' check (char_length(caption) <= 300),
  created_at timestamptz not null default now(),
  check (path like business_id::text || '/%')
);
create index on public.business_photos (business_id, created_at desc);
alter table public.business_photos enable row level security;
grant select, insert, delete, update (caption) on public.business_photos to authenticated;
create policy "whoever can see the business" on public.business_photos for all to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id))
  with check (exists (select 1 from public.businesses b where b.id = business_id));

alter table public.children add column letters text not null default 'chalk' check (char_length(letters) <= 20);

/* Whether a channel is the one of your couple. A child's tablet listens too: it waits for a parent's answer. */
create function public.is_our_channel(channel text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.relationship_members m
    where m.user_id = auth.uid() and m.left_at is null and channel = 'couple:' || m.relationship_id
  ) or exists (
    select 1 from public.child_devices d where d.user_id = auth.uid() and channel = 'couple:' || d.relationship_id
  );
$$;
revoke execute on function public.is_our_channel(text) from public, anon;
grant execute on function public.is_our_channel(text) to authenticated;

-- Only "something changed" goes over it, never what. Each phone then loads what it may see itself.
-- A database without the Realtime service, such as the one for the tests, doesn't have this table.
do $$
begin
  if to_regclass('realtime.messages') is null then return; end if;
  create policy "our couple hears it" on realtime.messages for select to authenticated
    using (extension = 'broadcast' and (select public.is_our_channel((select realtime.topic()))));
  create policy "our couple says it" on realtime.messages for insert to authenticated
    with check (extension = 'broadcast' and (select public.is_our_channel((select realtime.topic()))));
end $$;

-- Pages that someone arranged get the new card once. From then on it is theirs to move or take off.
update public.personal_settings set layouts = jsonb_set(layouts, '{business}', layouts -> 'business' || '[{"id": "photos"}]')
  where jsonb_typeof(layouts -> 'business') = 'array' and not layouts -> 'business' @> '[{"id": "photos"}]';
