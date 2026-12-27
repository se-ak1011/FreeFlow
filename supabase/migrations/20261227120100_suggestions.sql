-- Something nice for the two of them that isn't a to-do, such as a date night: yes, no, or another time.
create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  note text not null default '' check (char_length(note) <= 2000),
  day date,
  starts time,
  created_at timestamptz not null default now(),
  -- The rest is written only by answer_suggestion.
  state text not null default 'open' check (state in ('open', 'yes', 'no')),
  -- Who came up with the time it is about now. The other one says yes to it.
  asked_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  changed_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  changed_at timestamptz not null default now(),
  -- Where it is in the calendar, after a yes.
  event_id uuid references public.events (id) on delete set null,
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
grant select, insert (relationship_id, title, note, day, starts), delete on public.suggestions to authenticated;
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
  if s.id is null or not public.is_member(s.relationship_id) or (answer = 'yes' and (s.asked_by = me or s.state <> 'open'))
     or (answer = 'time' and new_day is null) or (answer = 'note' and trim(words) = '') then
    raise exception 'not_allowed';
  end if;
  insert into public.suggestion_notes (suggestion_id, author_id, said, body, day, starts)
    values (s.id, me, answer, trim(words), case when answer = 'time' then new_day end, case when answer = 'time' then new_time end);
  if answer = 'note' then
    update public.suggestions set changed_by = me, changed_at = now() where id = s.id;
    return;
  end if;
  if s.event_id is not null then delete from public.events where id = s.event_id; end if;
  if answer = 'yes' and s.day is not null then
    insert into public.events (relationship_id, title, event_date, start_time, created_by)
      values (s.relationship_id, s.title, s.day, s.starts, s.created_by) returning id into event;
  end if;
  update public.suggestions set
    state = case answer when 'yes' then 'yes' when 'no' then 'no' else 'open' end,
    day = case when answer = 'time' then new_day else s.day end,
    starts = case when answer = 'time' then new_time else s.starts end,
    asked_by = case when answer = 'time' then me else s.asked_by end,
    event_id = event, changed_by = me, changed_at = now()
  where id = s.id;
end;
$$;
revoke execute on function public.answer_suggestion(uuid, text, text, date, time) from public, anon;
grant execute on function public.answer_suggestion(uuid, text, text, date, time) to authenticated;

-- Pages that someone arranged get the new card once. From then on it is theirs to move or take off.
update public.personal_settings set layouts = jsonb_set(layouts, '{us}', '[{"id": "suggestions", "wide": true}]' || (layouts -> 'us'))
  where jsonb_typeof(layouts -> 'us') = 'array' and not layouts -> 'us' @> '[{"id": "suggestions"}]';
