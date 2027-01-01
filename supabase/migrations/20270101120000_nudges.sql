-- What one does, the other hears about, also with the app closed. Every row is one message for one person.
create table public.nudges (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  for_user uuid not null references public.profiles (id) on delete cascade,
  -- Which switch it belongs to.
  kind text not null check (kind in ('doing', 'todos', 'calendar', 'us', 'games', 'house', 'kids')),
  title text not null,
  body text not null default '',
  url text not null,
  -- A new one takes the place of an older one with the same tag. From 'many:' on, several are told as one.
  tag text not null,
  created_at timestamptz not null default clock_timestamp(),
  seen_at timestamptz,
  pushed_at timestamptz
);
create index on public.nudges (for_user, created_at);
create index on public.nudges (relationship_id);
alter table public.nudges enable row level security;
revoke all on public.nudges from anon, authenticated;
grant select, update (seen_at) on public.nudges to authenticated;
create policy "your own" on public.nudges for select to authenticated using (for_user = (select auth.uid()));
create policy "seen" on public.nudges for update to authenticated using (for_user = (select auth.uid())) with check (for_user = (select auth.uid()));

-- Where to send them, and what each phone wants to hear. Nobody reads this but the function that sends.
create table public.push_phones (
  token text primary key check (char_length(token) between 10 and 300),
  user_id uuid not null references public.profiles (id) on delete cascade,
  off text[] not null default '{}',
  quiet_until timestamptz,
  -- Whether a locked screen may say what it is about.
  show boolean not null default true,
  -- Whether the last one got as far as Google or Apple.
  works boolean not null default true,
  updated_at timestamptz not null default now()
);
create index on public.push_phones (user_id);
alter table public.push_phones enable row level security;
revoke all on public.push_phones from anon, authenticated;

-- A phone belongs to whoever is signed in on it now. Says whether messages get through to it; if not, the app shows them itself while it is open.
create function public.keep_phone(phone text, off_kinds text[], quiet timestamptz, say boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  ok boolean;
begin
  if auth.uid() is null or exists (select from public.child_devices where user_id = auth.uid()) then raise exception 'not_allowed'; end if;
  insert into public.push_phones (token, user_id, off, quiet_until, show) values (phone, auth.uid(), coalesce(off_kinds, '{}'), quiet, coalesce(say, true))
  on conflict (token) do update set user_id = excluded.user_id, off = excluded.off, quiet_until = excluded.quiet_until, show = excluded.show, updated_at = now()
  returning works into ok;
  return ok;
end;
$$;
create function public.forget_phone(phone text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_phones where token = phone and user_id = auth.uid();
$$;
revoke execute on function public.keep_phone(text, text[], timestamptz, boolean), public.forget_phone(text) from public, anon;
grant execute on function public.keep_phone(text, text[], timestamptz, boolean), public.forget_phone(text) to authenticated;

-- One message for everybody else in the space.
create function public.nudge(rel uuid, what text, head text, words text, page text, mark text) returns void
language sql security definer set search_path = '' as $$
  insert into public.nudges (relationship_id, for_user, kind, title, body, url, tag)
  select rel, m.user_id, what, left(head, 200), left(coalesce(words, ''), 300), page, mark
  from public.relationship_members m
  -- Not while a space or an account is being deleted: nobody is left to tell.
  join public.relationships r on r.id = m.relationship_id
  join public.profiles p on p.id = m.user_id
  where m.relationship_id = rel and m.left_at is null and m.user_id is distinct from auth.uid();
$$;

create function public.tell_the_other() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  who text;
  other text;
  rel uuid;
  s public.suggestions;
begin
  select display_name into who from public.profiles where id = me;
  -- What the system tidies up is no news. Only a bridge is finished by nobody.
  if me is null and tg_table_name <> 'bridges' then return null; end if;

  case tg_table_name
  when 'activities' then
    -- What is only for one stays with them.
    if exists (select from public.tasks where id = new.item_id and private_to is not null)
      or exists (select from public.routine_items where id = new.item_id and private_to is not null) then return null; end if;
    if tg_op = 'INSERT' then
      if new.ended_at is null then perform public.nudge(new.relationship_id, 'doing', who || ' started something', new.title, '/home', 'doing:' || new.id); end if;
    elsif old.ended_at is null and new.ended_at is not null and new.kind in ('free', 'event', 'work') and new.started_at > now() - interval '12 hours' then
      perform public.nudge(new.relationship_id, 'doing', who || ' is finished', new.title, '/home', 'doing:' || new.id);
    end if;

  when 'tasks' then
    if new.private_to is not null then return null; end if;
    if tg_op = 'INSERT' then
      if new.completed_at is not null then return null; end if;
      perform public.nudge(new.relationship_id, 'todos', who || case when new.assigned_to is not null and new.assigned_to <> me then ' has a to-do for you' else ' added a to-do' end, new.title, '/household/tasks', 'many:todo:' || me);
    elsif old.completed_at is null and new.completed_at is not null then
      perform public.nudge(new.relationship_id, 'doing', who || ' got something done', new.title, '/household/tasks', 'many:done:' || me);
    elsif new.completed_at is null and (old.private_to is not null or (new.assigned_to is not null and new.assigned_to <> me and new.assigned_to is distinct from old.assigned_to)) then
      perform public.nudge(new.relationship_id, 'todos', who || case when new.assigned_to <> me then ' has a to-do for you' else ' shared a to-do' end, new.title, '/household/tasks', 'many:todo:' || me);
    end if;

  when 'day_marks' then
    if new.state is distinct from 'done' then return null; end if;
    if tg_op = 'UPDATE' then if old.state = 'done' then return null; end if; end if;
    select title into other from public.routine_items where id = new.item_id and private_to is null;
    -- Appointments and to-dos have marks too. A to-do is told when it is ticked off itself.
    if other is null then select title into other from public.events where id = new.item_id; end if;
    if other is not null then perform public.nudge(new.relationship_id, 'doing', who || ' got something done', other, '/home', 'many:done:' || me); end if;

  when 'events' then
    if tg_op = 'DELETE' then
      if old.event_date >= current_date or old.repeats is not null then perform public.nudge(old.relationship_id, 'calendar', who || ' took something off the calendar', old.title, '/calendar', 'many:event:' || me); end if;
      return null;
    end if;
    if tg_op = 'INSERT' then
      -- A yes to a suggestion puts it there, and the yes is the news.
      if exists (select from public.suggestions where relationship_id = new.relationship_id and title = new.title and day = new.event_date and asks and state = 'open' and asked_by <> me) then return null; end if;
      perform public.nudge(new.relationship_id, 'calendar', who || ' put something in the calendar', new.title || to_char(new.event_date, ', FMDy FMDD FMMon') || coalesce(to_char(new.start_time, ' at HH24:MI'), ''), '/calendar', 'many:event:' || me);
    elsif (new.event_date, new.start_time) is distinct from (old.event_date, old.start_time) then
      perform public.nudge(new.relationship_id, 'calendar', who || ' moved something in the calendar', new.title || to_char(new.event_date, ', FMDy FMDD FMMon') || coalesce(to_char(new.start_time, ' at HH24:MI'), ''), '/calendar', 'event:' || new.id);
    end if;

  when 'suggestions' then
    perform public.nudge(new.relationship_id, 'us', who || case when new.talk then ' would like to talk' when new.asks then ' has an idea for you two' else ' left you a note' end,
      case when new.talk then 'Tap to see what they need and when.' else new.title end, case when new.talk then '/us/talk' when new.asks then '/us/suggestions' else '/home' end, 'suggestion:' || new.id);

  when 'suggestion_notes' then
    select * into s from public.suggestions where id = new.suggestion_id;
    perform public.nudge(s.relationship_id, 'us', who || case new.said when 'yes' then ' said yes' when 'no' then ' said not this time' when 'time' then ' asked for another time' else ' wrote back' end,
      case when s.talk then 'About your talk' else s.title end, case when s.talk then '/us/talk' else '/us/suggestions' end, 'suggestion:' || s.id);

  when 'check_ins' then
    perform public.nudge(new.relationship_id, 'us', who || ' started a check-in', 'A few questions about the two of you.', '/us/check-ins/' || new.id, 'check-in:' || new.id);
  when 'check_in_responses' then
    if new.submitted_at is null then return null; end if;
    if tg_op = 'UPDATE' then if old.submitted_at is not null then return null; end if; end if;
    perform public.nudge(new.relationship_id, 'us', who || ' answered the check-in', 'When you both have, you can read it together.', '/us/check-ins/' || new.check_in_id, 'check-in:' || new.check_in_id);

  when 'bridges' then
    if tg_op = 'UPDATE' then
      if old.finished_at is null and new.finished_at is not null and not new.stopped then
        perform public.nudge(new.relationship_id, 'us', 'Your bridge is ready', 'You can both read what Flow made of it.', '/us/bridges/' || new.id, 'bridge:' || new.id);
        return null;
      end if;
      if old.opened_at is not null then return null; end if;
    end if;
    if new.opened_at is not null and me is not null then perform public.nudge(new.relationship_id, 'us', who || ' would like to understand you', 'There is a bridge for the two of you.', '/us/bridges/' || new.id, 'bridge:' || new.id); end if;

  when 'goals' then
    perform public.nudge(new.relationship_id, 'us', who || case new.kind when 'agreement' then ' wrote down an agreement' else ' added a goal' end, new.title, '/us/goals', 'goal:' || new.id);

  when 'energy_tags' then
    for rel in select m.relationship_id from public.relationship_members m join public.relationships r on r.id = m.relationship_id and r.kind = 'couple' where m.user_id = me and m.left_at is null loop
      perform public.nudge(rel, 'us', who || case new.kind when 'flare' then ' is having a flare' else ' has little energy today' end, new.message, '/home', 'energy:' || me);
    end loop;

  when 'matches' then
    other := case new.game when 'four' then '4 in a row' when 'sea' then 'Sea battle' when 'fish' then 'Go fish' when 'dots' then 'Dots & boxes' else initcap(new.game) end;
    if tg_op = 'INSERT' then
      perform public.nudge(new.relationship_id, 'games', who || ' wants to play', other, '/games/' || new.game || '?together=1', 'match:' || new.id);
    elsif old.winner is null and new.winner is not null then
      perform public.nudge(new.relationship_id, 'games', 'Your game with ' || who || ' is over', other || case when new.winner = 2 then ': a draw' when (new.winner = 0) = (new.first = me) then ': ' || who || ' won' else ': you won!' end, '/games/' || new.game || '?together=1', 'match:' || new.id);
    elsif cardinality(new.moves) > cardinality(old.moves) then
      perform public.nudge(new.relationship_id, 'games', who || ' made a move', other, '/games/' || new.game || '?together=1', 'match:' || new.id);
    end if;

  when 'shopping_items' then
    if tg_op = 'INSERT' then
      if new.purchased_at is null then perform public.nudge(new.relationship_id, 'house', who || ' added to the shopping', new.name, '/household/shopping', 'many:shopping:' || me); end if;
    elsif old.purchased_at is null and new.purchased_at is not null then
      perform public.nudge(new.relationship_id, 'house', who || ' is buying things', new.name, '/household/shopping', 'many:bought:' || me);
    end if;
  when 'meals' then
    if tg_op = 'UPDATE' then if new.title = old.title then return null; end if; end if;
    perform public.nudge(new.relationship_id, 'house', who || ' planned a meal', new.title || to_char(new.day, ', FMDy'), '/household/meals', 'many:meal:' || me);
  when 'household_notes' then
    perform public.nudge(new.relationship_id, 'house', who || case new.kind when 'reminder' then ' added a reminder' else ' wrote a note' end, new.title, '/household', 'many:note:' || me);
  when 'routine_items' then
    if new.private_to is null then perform public.nudge(new.relationship_id, 'house', who || ' added something that comes back', new.title, '/routine', 'many:routine:' || me); end if;

  when 'kid_points' then
    select name into other from public.children where id = new.child_id;
    if new.approved_at is null then perform public.nudge(new.relationship_id, 'kids', other || ' did a job', new.title, '/kids', 'many:points:' || new.child_id);
    elsif tg_op = 'INSERT' then perform public.nudge(new.relationship_id, 'kids', who || ' gave ' || other || ' points', new.title, '/kids', 'many:given:' || new.child_id); end if;
  when 'kid_wants' then
    select name into other from public.children where id = new.child_id;
    perform public.nudge(new.relationship_id, 'kids', other || ' would like to do something', new.title, '/kids', 'many:want:' || new.child_id);
  when 'kid_wishes' then
    if old.asked_at is null and new.asked_at is not null then
      select name into other from public.children where id = new.child_id;
      perform public.nudge(new.relationship_id, 'kids', other || ' is asking for a wish', new.title, '/kids', 'wish:' || new.id);
    end if;
  else null;
  end case;
  return null;
exception when others then
  -- A message is never worth losing what someone did.
  raise warning 'No nudge for %: %', tg_table_name, sqlstate;
  return null;
end;
$$;

create trigger tell after insert or update on public.activities for each row execute function public.tell_the_other();
create trigger tell after insert or update on public.tasks for each row execute function public.tell_the_other();
create trigger tell after insert or update on public.day_marks for each row execute function public.tell_the_other();
create trigger tell after insert or update or delete on public.events for each row execute function public.tell_the_other();
create trigger tell after insert on public.suggestions for each row execute function public.tell_the_other();
create trigger tell after insert on public.suggestion_notes for each row execute function public.tell_the_other();
create trigger tell after insert on public.check_ins for each row execute function public.tell_the_other();
create trigger tell after insert or update on public.check_in_responses for each row execute function public.tell_the_other();
create trigger tell after insert or update on public.bridges for each row execute function public.tell_the_other();
create trigger tell after insert on public.goals for each row execute function public.tell_the_other();
create trigger tell after insert or update on public.energy_tags for each row execute function public.tell_the_other();
create trigger tell after insert or update on public.matches for each row execute function public.tell_the_other();
create trigger tell after insert or update on public.shopping_items for each row execute function public.tell_the_other();
create trigger tell after insert or update on public.meals for each row execute function public.tell_the_other();
create trigger tell after insert on public.household_notes for each row execute function public.tell_the_other();
create trigger tell after insert on public.routine_items for each row execute function public.tell_the_other();
create trigger tell after insert on public.kid_points for each row execute function public.tell_the_other();
create trigger tell after insert on public.kid_wants for each row execute function public.tell_the_other();
create trigger tell after update on public.kid_wishes for each row execute function public.tell_the_other();

-- Hands each one to the function that sends it. Where that is stands in the vault as push_url; without it nothing is sent.
create extension if not exists pg_net;
create function public.send_nudge() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  address text;
begin
  delete from public.nudges where for_user = new.for_user and created_at < now() - interval '7 days';
  if not exists (select from public.push_phones where user_id = new.for_user) then return null; end if;
  select decrypted_secret into address from vault.decrypted_secrets where name = 'push_url';
  if address is not null then perform net.http_post(url := address, body := jsonb_build_object('id', new.id)); end if;
  return null;
exception when others then
  raise warning 'Nudge not sent: %', sqlstate;
  return null;
end;
$$;
create trigger send after insert on public.nudges for each row execute function public.send_nudge();
revoke execute on function public.nudge(uuid, text, text, text, text, text), public.tell_the_other(), public.send_nudge() from public, anon, authenticated;
