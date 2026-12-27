-- Sticky notes for the other's Home. Most suggest something nice, such as a date night: yes, no, or another time.
-- Some just say something. They aren't kept: whoever read the last word swipes the note away, and it is gone.
create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  note text not null default '' check (char_length(note) <= 2000),
  day date,
  starts time,
  -- Without a question there is nothing to answer.
  asks boolean not null default true,
  created_at timestamptz not null default now(),
  -- The rest is written only by answer_suggestion.
  state text not null default 'open' check (state in ('open', 'yes', 'no')),
  -- Who came up with the time it is about now. The other one says yes to it.
  asked_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  changed_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  changed_at timestamptz not null default now(),
  -- Where it is in the calendar, after a yes.
  event_id uuid references public.events (id) on delete set null,
  -- Whose Home it is off, although it still hangs on the other's.
  gone_for uuid[] not null default '{}',
  check (starts is null or day is not null)
);
create index on public.suggestions (relationship_id, changed_at desc);
create index on public.suggestions (event_id);

-- What they said about it, in order.
create table public.suggestion_notes (
  id uuid primary key default gen_random_uuid(),
  suggestion_id uuid not null references public.suggestions (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  said text not null check (said in ('yes', 'no', 'time', 'note')),
  body text not null default '' check (char_length(body) <= 2000),
  day date,
  starts time,
  created_at timestamptz not null default clock_timestamp()
);
create index on public.suggestion_notes (suggestion_id, created_at);

alter table public.suggestions enable row level security;
alter table public.suggestion_notes enable row level security;
revoke all on public.suggestions, public.suggestion_notes from anon, authenticated;
grant select, insert (relationship_id, title, note, day, starts, asks), delete on public.suggestions to authenticated;
grant select on public.suggestion_notes to authenticated;
create policy "members see" on public.suggestions for select to authenticated using (public.is_member(relationship_id));
create policy "members suggest" on public.suggestions for insert to authenticated
  with check (public.is_member(relationship_id) and created_by = (select auth.uid()));
create policy "members clear away" on public.suggestions for delete to authenticated using (public.is_member(relationship_id));
create policy "members see" on public.suggestion_notes for select to authenticated
  using (exists (select 1 from public.suggestions s where s.id = suggestion_id));

-- An answer. A yes to something with a day puts it in the calendar; anything else takes it out again.
create function public.answer_suggestion(suggestion uuid, answer text, words text default '', new_day date default null, new_time time default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.suggestions;
  me uuid := auth.uid();
  event uuid;
begin
  select * into s from public.suggestions where id = suggestion for update;
  -- Nobody can say yes to their own idea.
  if s.id is null or not public.is_member(s.relationship_id) or not s.asks or (answer = 'yes' and (s.asked_by = me or s.state <> 'open'))
     or (answer = 'time' and new_day is null) or (answer = 'note' and trim(words) = '') then
    raise exception 'not_allowed';
  end if;
  insert into public.suggestion_notes (suggestion_id, author_id, said, body, day, starts)
    values (s.id, me, answer, trim(words), case when answer = 'time' then new_day end, case when answer = 'time' then new_time end);
  if answer = 'note' then
    update public.suggestions set changed_by = me, changed_at = now(), gone_for = array[me] where id = s.id;
    return;
  end if;
  if s.event_id is not null then delete from public.events where id = s.event_id; end if;
  if answer = 'yes' and s.day is not null then
    insert into public.events (relationship_id, title, event_date, start_time, created_by)
      values (s.relationship_id, s.title, s.day, s.starts, s.created_by) returning id into event;
    -- They both know already, so it is news to nobody.
    insert into public.seen (user_id, item_id) select user_id, event from public.relationship_members where relationship_id = s.relationship_id and left_at is null;
  end if;
  update public.suggestions set
    state = case answer when 'yes' then 'yes' when 'no' then 'no' else 'open' end,
    day = case when answer = 'time' then new_day else s.day end,
    starts = case when answer = 'time' then new_time else s.starts end,
    asked_by = case when answer = 'time' then me else s.asked_by end,
    event_id = event, changed_by = me, changed_at = now(), gone_for = array[me]
  where id = s.id;
end;
$$;
revoke execute on function public.answer_suggestion(uuid, text, text, date, time) from public, anon;
grant execute on function public.answer_suggestion(uuid, text, text, date, time) to authenticated;

-- Swiping a note off Home. A question has to be answered first, with words if need be, unless its day has passed.
create function public.peel_suggestion(suggestion uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.suggestions;
  me uuid := auth.uid();
  last text;
begin
  select * into s from public.suggestions where id = suggestion for update;
  -- Taken back or swiped away already.
  if s.id is null then return; end if;
  if not public.is_member(s.relationship_id) then raise exception 'not_allowed'; end if;
  select said into last from public.suggestion_notes where suggestion_id = s.id order by created_at desc limit 1;
  -- Whoever reads the last word is done with it. After words back and forth a plain question is no longer in the way.
  if (s.changed_by <> me and (not s.asks or s.state <> 'open' or s.asked_by = me
      or (last = 'note' and exists (select 1 from public.suggestion_notes where suggestion_id = s.id and author_id = me)))) or (s.state = 'open' and s.asks and s.day <= current_date and s.asked_by <> me and s.changed_by <> me) then
    delete from public.suggestions where id = s.id;
  elsif s.asked_by = me or s.changed_by = me then
    update public.suggestions set gone_for = array(select distinct unnest(gone_for || me)) where id = s.id;
  else
    raise exception 'not_allowed';
  end if;
end;
$$;
revoke execute on function public.peel_suggestion(uuid) from public, anon;
grant execute on function public.peel_suggestion(uuid) to authenticated;

-- What nobody swiped away goes by itself, some time after it mattered.
create function public.clear_old_suggestions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.suggestions where relationship_id = new.relationship_id
    and (day < current_date - 14 or (state <> 'open' and changed_at < now() - interval '14 days'));
  return new;
end;
$$;
revoke execute on function public.clear_old_suggestions() from public, anon, authenticated;
create trigger clear_old_suggestions before insert on public.suggestions for each row execute function public.clear_old_suggestions();

-- Pages that someone arranged get the new card once. From then on it is theirs to move or take off.
update public.personal_settings set layouts = jsonb_set(layouts, '{us}', '[{"id": "suggestions", "wide": true}]' || (layouts -> 'us'))
  where jsonb_typeof(layouts -> 'us') = 'array' and not layouts -> 'us' @> '[{"id": "suggestions"}]';
