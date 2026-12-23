-- Shared finances, businesses with a tax pot and receipts, and how each person's app looks.

-- How the app looks for one person, and which optional spaces they use.
create table public.personal_settings (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  palette text not null default 'purple' check (char_length(palette) <= 30),
  lettering text not null default 'handwritten' check (char_length(lettering) <= 30),
  -- For the business spaces, which people may want to look more serious.
  work_lettering text not null default 'clean' check (char_length(work_lettering) <= 30),
  -- Photo behind each space: {"home": "<path in the backgrounds bucket>"}
  backgrounds jsonb not null default '{}' check (jsonb_typeof(backgrounds) = 'object'),
  -- The cards on each page, in order: {"home": [{"id": "tasks", "wide": true}]}. Pages without an entry use the standard layout.
  layouts jsonb not null default '{}' check (jsonb_typeof(layouts) = 'object' and pg_column_size(layouts) < 20000),
  -- Optional tabs
  money boolean not null default true,
  business boolean not null default false
);
alter table public.personal_settings enable row level security;
grant select, insert, update on public.personal_settings to authenticated;
create policy "own" on public.personal_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Money that comes in or goes out, once or on a schedule. The app works out the payment dates.
create table public.money_items (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  title text not null check (char_length(title) between 1 and 200),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null check (char_length(category) <= 30),
  repeats text not null check (repeats in ('once', 'weekly', 'monthly', 'quarterly', 'yearly')),
  starts_on date not null,
  -- Last day it can still be charged, for something cancelled.
  ends_on date,
  paid_by uuid,
  created_at timestamptz not null default now(),
  foreign key (relationship_id, paid_by)
    references public.relationship_members (relationship_id, user_id) on delete set null (paid_by),
  check (ends_on is null or ends_on >= starts_on)
);
create index on public.money_items (relationship_id);
alter table public.money_items enable row level security;
grant select, insert, update, delete on public.money_items to authenticated;
create policy "members manage" on public.money_items for all to authenticated
  using (public.is_member(relationship_id)) with check (public.is_member(relationship_id));

-- Like a quick note, a business is either private (owner_id) or shared (relationship_id).
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  relationship_id uuid references public.relationships (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  about text not null default '' check (char_length(about) <= 10000),
  stage text not null default 'idea' check (stage in ('idea', 'building', 'running', 'paused')),
  -- Share of income to put aside for tax, used for income added from now on.
  tax_rate smallint not null default 30 check (tax_rate between 0 and 100),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(owner_id, relationship_id) = 1)
);
create index on public.businesses (owner_id);
create index on public.businesses (relationship_id);
alter table public.businesses enable row level security;
grant select, delete, insert (owner_id, relationship_id, name, about, stage, tax_rate),
  update (owner_id, relationship_id, name, about, stage, tax_rate) on public.businesses to authenticated;
create policy "own, or shared with members" on public.businesses for all to authenticated
  using (owner_id = (select auth.uid()) or public.is_member(relationship_id))
  with check (owner_id = (select auth.uid()) or public.is_member(relationship_id));

create table public.business_tasks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.business_tasks (business_id);

create table public.business_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  -- Customer for income, shop for an expense.
  title text not null check (char_length(title) between 1 and 200),
  amount numeric(12, 2) not null check (amount > 0),
  happened_on date not null,
  category text not null check (char_length(category) <= 30),
  -- Income: whether the money has arrived, and the share put aside for tax at the time.
  paid boolean not null default true,
  tax_rate smallint not null default 0 check (tax_rate between 0 and 100),
  -- Expense: how much of it was for the business, its receipt, and whether someone should check it.
  business_share smallint not null default 100 check (business_share between 0 and 100),
  receipt_path text,
  needs_review boolean not null default false,
  created_at timestamptz not null default now(),
  check (receipt_path is null or receipt_path like business_id::text || '/%')
);
create index on public.business_entries (business_id, happened_on desc);

-- What belongs to a business is open to whoever can see the business: the policies below look it
-- up as the caller, so the rules on public.businesses decide.
do $$
declare t text;
begin
  foreach t in array array['business_tasks', 'business_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "whoever can see the business" on public.%I for all to authenticated
      using (exists (select 1 from public.businesses b where b.id = business_id))
      with check (exists (select 1 from public.businesses b where b.id = business_id))', t);
  end loop;
end $$;

-- Photos: private buckets. Receipts are at <business id>/<file>, backgrounds at <user id>/<file>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('receipts', 'receipts', false, 5242880, array['image/jpeg']),
  ('backgrounds', 'backgrounds', false, 5242880, array['image/jpeg']);
create policy "receipts of businesses you can see" on storage.objects for all to authenticated
  using (bucket_id = 'receipts' and exists (select 1 from public.businesses b where b.id::text = (storage.foldername(objects.name))[1]))
  with check (bucket_id = 'receipts' and exists (select 1 from public.businesses b where b.id::text = (storage.foldername(objects.name))[1]));
create policy "own backgrounds" on storage.objects for all to authenticated
  using (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- As before. Shared quick notes, finances and businesses now move along into the joint space too.
create or replace function public.accept_invitation(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  invite public.partner_invitations;
  rel public.relationships;
  mine uuid;
  returning_member boolean;
  t text;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  select * into invite from public.partner_invitations
    where code = upper(regexp_replace(invite_code, '[^A-Za-z0-9]', '', 'g'))
    for update;
  if invite.id is null or invite.accepted_at is not null or invite.expires_at < now() then
    raise exception 'invalid_invitation';
  end if;
  if invite.created_by = me then raise exception 'own_invitation'; end if;

  select * into rel from public.relationships where id = invite.relationship_id for update;
  if (select count(*) from public.relationship_members where relationship_id = rel.id and left_at is null) <> 1 then
    raise exception 'invalid_invitation';
  end if;
  returning_member := exists (
    select 1 from public.relationship_members where relationship_id = rel.id and user_id = me);
  if rel.closed and not returning_member then raise exception 'relationship_closed'; end if;

  select relationship_id into mine from public.relationship_members
    where user_id = me and left_at is null;
  if mine is not null then
    if exists (select 1 from public.relationship_members where relationship_id = mine and user_id <> me)
       or (select closed from public.relationships where id = mine) then
      raise exception 'already_connected';
    end if;
    -- I had only been preparing a space on my own: bring its contents along.
    delete from public.relationship_members where relationship_id = mine and user_id = me;
  end if;

  insert into public.relationship_members (relationship_id, user_id) values (rel.id, me)
    on conflict (relationship_id, user_id) do update set left_at = null, joined_at = now();

  if mine is not null then
    foreach t in array array['tasks', 'shopping_lists', 'events', 'household_notes',
                             'goals', 'conversations', 'check_ins', 'interpretations', 'quick_notes',
                             'money_items', 'businesses'] loop
      execute format('update public.%I set relationship_id = $1 where relationship_id = $2', t) using rel.id, mine;
    end loop;
    delete from public.relationships where id = mine;
  end if;

  update public.partner_invitations set accepted_by = me, accepted_at = now() where id = invite.id;
  return rel.id;
end;
$$;
