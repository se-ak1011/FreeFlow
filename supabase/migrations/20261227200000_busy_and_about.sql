-- What someone is doing right now, because they pressed Start: the other one sees that they are at the dentist.
-- Only they can start or stop it. The app forgets it after two weeks.
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  person_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('event', 'work', 'routine', 'task', 'todo', 'free')),
  -- What it is about. Nothing for something that isn't planned anywhere.
  item_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  -- The day on the phone of who started it.
  day date not null,
  started_at timestamptz not null default now(),
  -- When it was meant to be over, if that is known.
  ends_about timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'free') = (item_id is null))
);
-- Nobody does two things at once.
create unique index one_at_a_time on public.activities (person_id) where ended_at is null;
create index on public.activities (relationship_id, day);
create index on public.activities (item_id) where ended_at is null;
alter table public.activities enable row level security;
revoke all on public.activities from anon, authenticated;
grant select, delete, insert (relationship_id, kind, item_id, title, day, started_at, ends_about), update (ended_at) on public.activities to authenticated;
create policy "members read" on public.activities for select to authenticated using (public.is_member(relationship_id));
create policy "start your own" on public.activities for insert to authenticated
  with check (person_id = (select auth.uid()) and public.is_member(relationship_id));
create policy "stop your own" on public.activities for update to authenticated
  using (person_id = (select auth.uid()) and public.is_member(relationship_id)) with check (person_id = (select auth.uid()));
create policy "forget your own" on public.activities for delete to authenticated using (person_id = (select auth.uid()));

-- Something that is ticked off is over, whoever ticked it.
create function public.done_is_over() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.activities set ended_at = now()
    where item_id = (to_jsonb(new) ->> tg_argv[0])::uuid and ended_at is null and public.is_member(relationship_id);
  return null;
end;
$$;
revoke execute on function public.done_is_over() from public, anon, authenticated;
create trigger over after update of completed_at on public.tasks for each row when (new.completed_at is not null) execute function public.done_is_over('id');
create trigger over after update of completed_at on public.business_tasks for each row when (new.completed_at is not null) execute function public.done_is_over('id');
create trigger over after insert or update of state on public.day_marks for each row when (new.state = 'done') execute function public.done_is_over('item_id');

-- Who someone is, in their own words. Both read it, and only they write it.
create table public.about_me (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  photo_path text check (char_length(photo_path) <= 200),
  -- 1990-05-14, or --05-14 for who keeps the year to themselves.
  birthday text not null default '' check (birthday = '' or birthday ~ '^([12][0-9]{3}|-)-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
  bio text not null default '' check (char_length(bio) <= 1000),
  job text not null default '' check (char_length(job) <= 1000),
  hobbies text not null default '' check (char_length(hobbies) <= 1000),
  loves text not null default '' check (char_length(loves) <= 1000),
  food text not null default '' check (char_length(food) <= 1000),
  avoid text not null default '' check (char_length(avoid) <= 1000),
  sizes text not null default '' check (char_length(sizes) <= 1000),
  wishes text not null default '' check (char_length(wishes) <= 1000),
  -- Small things they enjoy while they wait for something.
  breaks text[] not null default '{}' check (cardinality(breaks) <= 40 and char_length(array_to_string(breaks, '')) <= 4000),
  updated_at timestamptz not null default now()
);
create index on public.about_me (photo_path) where photo_path is not null;
alter table public.about_me enable row level security;
revoke all on public.about_me from anon, authenticated;
grant select, insert, update, delete on public.about_me to authenticated;
create policy "read self and partner" on public.about_me for select to authenticated
  using (user_id = (select auth.uid()) or public.is_partner(user_id));
create policy "write own" on public.about_me for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own" on public.about_me for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own" on public.about_me for delete to authenticated using (user_id = (select auth.uid()));
create trigger own_file before insert or update on public.about_me for each row execute function public.own_file_only('photo_path');

-- Faces are at <whose>/<file>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('people', 'people', false, 5242880, array['image/jpeg']);
create policy "see your own face and your partner's" on storage.objects for select to authenticated
  using (bucket_id = 'people' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.about_me a where a.photo_path = name)));
create policy "add your own face" on storage.objects for insert to authenticated
  with check (bucket_id = 'people' and (storage.foldername(name))[1] = (select auth.uid())::text and not (select public.is_child_tablet()));
create policy "remove your own face" on storage.objects for delete to authenticated
  using (bucket_id = 'people' and (storage.foldername(name))[1] = (select auth.uid())::text);
