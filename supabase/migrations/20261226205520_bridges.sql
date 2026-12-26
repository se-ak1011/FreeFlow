-- A bridge between two people: each writes their own side of something that happened, and Flow puts what helps in between.
-- Nobody ever sees the other's own words. Nothing here tells one person whether the other has written, or why a bridge isn't finished:
-- that could give away someone who needs help.
create table public.bridges (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- A few words that both see.
  topic text not null check (char_length(topic) between 1 and 80),
  created_at timestamptz not null default now(),
  -- The rest is written only by the Edge Function.
  -- When the first side was in and safe to go on with. Until then the other person doesn't see that there is a bridge.
  opened_at timestamptz,
  result jsonb,
  finished_at timestamptz,
  -- Safety came first. Nobody can read this column.
  stopped boolean not null default false,
  unique (id, relationship_id)
);
create index on public.bridges (relationship_id, created_at desc);

-- One person's side. Only that person can ever read it, together with what is meant for them alone.
create table public.bridge_sides (
  bridge_id uuid not null,
  relationship_id uuid not null,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  happened text not null default '' check (char_length(happened) <= 4000),
  feelings text not null default '' check (char_length(feelings) <= 2000),
  needs text not null default '' check (char_length(needs) <= 2000),
  -- Written only by the Edge Function. From sent_at on the words can't change.
  sent_at timestamptz,
  -- How to say it so that the other can hear it.
  say jsonb,
  -- What kind of support to show.
  help text[],
  primary key (bridge_id, user_id),
  foreign key (bridge_id, relationship_id) references public.bridges (id, relationship_id) on update cascade on delete cascade
);

alter table public.bridges enable row level security;
alter table public.bridge_sides enable row level security;
revoke all on public.bridges, public.bridge_sides from anon, authenticated;

grant select (id, relationship_id, created_by, topic, created_at, opened_at, result, finished_at), insert (relationship_id, topic), delete on public.bridges to authenticated;
create policy "whoever started it, and the other once it is open" on public.bridges for select to authenticated
  using (public.is_member(relationship_id) and (created_by = (select auth.uid()) or opened_at is not null));
create policy "members start" on public.bridges for insert to authenticated
  with check (public.is_member(relationship_id) and created_by = (select auth.uid()));
-- Always possible for both, also when the other has written: refusing would tell.
create policy "both clear away" on public.bridges for delete to authenticated
  using (public.is_member(relationship_id) and (created_by = (select auth.uid()) or opened_at is not null));

grant select, insert (bridge_id, relationship_id, happened, feelings, needs), update (happened, feelings, needs) on public.bridge_sides to authenticated;
create policy "own" on public.bridge_sides for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member(relationship_id));
create policy "write own" on public.bridge_sides for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.bridges b where b.id = bridge_id and b.finished_at is null));
create policy "change own until sent" on public.bridge_sides for update to authenticated
  using (user_id = (select auth.uid()) and public.is_member(relationship_id) and sent_at is null)
  with check (user_id = (select auth.uid()));

-- Takes away the note with support, for someone whose phone may be looked at.
create function public.hide_bridge_note(bridge uuid) returns void
language sql security definer set search_path = '' as $$
  update public.bridge_sides set help = null where bridge_id = bridge and user_id = auth.uid();
$$;
revoke execute on function public.hide_bridge_note(uuid) from public, anon;
grant execute on function public.hide_bridge_note(uuid) to authenticated;
