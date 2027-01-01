-- Who hears about what. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name":"Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"display_name":"Ben"}'),
  ('00000000-0000-0000-0000-00000000000c', 'cara@example.com', '{"display_name":"Cara"}');
create function pg_temp.become(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000000' || who, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on function pg_temp.become(text) to authenticated;
-- What someone heard last.
create function pg_temp.heard(who text) returns text language sql security definer as $$
  select title || '|' || body from public.nudges where for_user = ('00000000-0000-0000-0000-00000000000' || who)::uuid order by created_at desc limit 1;
$$;
create function pg_temp.heard_in_all(who text) returns bigint language sql security definer as $$
  select count(*) from public.nudges where for_user = ('00000000-0000-0000-0000-00000000000' || who)::uuid;
$$;
grant execute on function pg_temp.heard(text), pg_temp.heard_in_all(text) to authenticated;
create temp table ids (key text primary key, id uuid, code text);
grant all on ids to authenticated;

select pg_temp.become('a');
insert into ids select 'rel', relationship_id, code from create_invitation();
insert into tasks (relationship_id, title) select id, 'Alone' from ids;
select is(pg_temp.heard_in_all('a') + pg_temp.heard_in_all('b'), 0::bigint, 'alone, nobody hears anything');
select pg_temp.become('b');
select accept_invitation((select code from ids where key = 'rel'));
select is(pg_temp.heard_in_all('a') + pg_temp.heard_in_all('b'), 0::bigint, 'moving in together makes no noise');

select pg_temp.become('a');
insert into activities (relationship_id, kind, title, day) select id, 'free', 'Dishes', current_date from ids;
select is(pg_temp.heard('b'), 'Alice started something|Dishes', 'starting something');
select is(pg_temp.heard_in_all('a'), 0::bigint, 'nobody hears about themselves');
update activities set ended_at = now();
select is(pg_temp.heard('b'), 'Alice is finished|Dishes', 'and ending it');
insert into tasks (relationship_id, title, assigned_to) select id, 'Bins out', '00000000-0000-0000-0000-00000000000b' from ids;
select is(pg_temp.heard('b'), 'Alice has a to-do for you|Bins out', 'a to-do for the other');
insert into tasks (relationship_id, title) select id, 'Post the letter' from ids;
select is(pg_temp.heard('b'), 'Alice added a to-do|Post the letter', 'a to-do for anyone');
update tasks set completed_at = now() where title = 'Bins out';
select is(pg_temp.heard('b'), 'Alice got something done|Bins out', 'ticking it off');
update tasks set completed_at = null where title = 'Bins out';

-- What is only for one stays with them.
insert into ids select 'n', null, pg_temp.heard_in_all('b')::text;
insert into tasks (relationship_id, title, assigned_to, private_to) select id, 'Buy a present', auth.uid(), auth.uid() from ids where key = 'rel';
update tasks set completed_at = now() where title = 'Buy a present';
insert into activities (relationship_id, kind, item_id, title, day) select relationship_id, 'task', id, title, current_date from tasks where title = 'Buy a present';
insert into routine_items (relationship_id, title, picture, starts, minutes, days, private_to) select id, 'Pill', 'sun', '08:00', 5, '{1,2,3,4,5,6,7}', auth.uid() from ids where key = 'rel';
insert into day_marks (relationship_id, day, item_id, state) select relationship_id, current_date, id, 'done' from routine_items;
insert into journal_entries (user_id, body) values (auth.uid(), 'Mine');
select is(pg_temp.heard_in_all('b')::text, (select code from ids where key = 'n'), 'nothing that is private is told');

insert into suggestions (relationship_id, title, day) select id, 'Film night', current_date + 2 from ids where key = 'rel';
select is(pg_temp.heard('b'), 'Alice has an idea for you two|Film night', 'an idea');
select pg_temp.become('b');
select answer_suggestion((select id from suggestions), 'yes');
select is(pg_temp.heard('a'), 'Ben said yes|Film night', 'a yes, and not the calendar on top of it');
insert into suggestions (relationship_id, title, day, talk) select id, 'The holidays', current_date + 1, true from ids where key = 'rel';
select is(pg_temp.heard('a'), 'Ben would like to talk|Tap to see what they need and when.', 'wanting to talk, without what about');
insert into events (relationship_id, title, event_date, start_time) select id, 'Dentist', '2099-05-04', '10:30' from ids where key = 'rel';
select is(pg_temp.heard('a'), 'Ben put something in the calendar|Dentist, Mon 4 May at 10:30', 'an appointment');
update events set start_time = '11:00' where title = 'Dentist';
select is(pg_temp.heard('a'), 'Ben moved something in the calendar|Dentist, Mon 4 May at 11:00', 'moving it');
update events set description = 'x' where title = 'Dentist';
delete from events where title = 'Dentist';
select is(pg_temp.heard('a'), 'Ben took something off the calendar|Dentist', 'taking it off');
insert into matches (relationship_id, game, first, second) select id, 'fish', auth.uid(), '00000000-0000-0000-0000-00000000000a' from ids where key = 'rel';
select is(pg_temp.heard('a'), 'Ben wants to play|Go fish', 'a game');
update matches set moves = '{1}';
select is(pg_temp.heard('a'), 'Ben made a move|Go fish', 'a move');
update matches set moves = '{1,2}', winner = 0;
select is(pg_temp.heard('a'), 'Your game with Ben is over|Go fish: Ben won', 'the end of it');
insert into shopping_lists (relationship_id, name) select id, 'Food' from ids where key = 'rel';
insert into shopping_items (relationship_id, list_id, name) select relationship_id, id, 'Milk' from shopping_lists;
select is(pg_temp.heard('a'), 'Ben added to the shopping|Milk', 'shopping');
insert into check_ins (relationship_id) select id from ids where key = 'rel';
select is(pg_temp.heard('a'), 'Ben started a check-in|A few questions about the two of you.', 'a check-in');
insert into energy_tags (kind, message, until) values ('flare', 'Slowly today', current_date);
select is(pg_temp.heard('a'), 'Ben is having a flare|Slowly today', 'a flare');

-- Who may see and change them.
select ok((select count(*) from nudges) > 0 and (select bool_and(for_user = auth.uid()) from nudges), 'everyone only sees their own');
select throws_ok($$ insert into nudges (relationship_id, for_user, kind, title, url, tag) select id, '00000000-0000-0000-0000-00000000000a', 'us', 'x', '/home', 'x' from ids where key = 'rel' $$, '42501', null, 'nobody makes one up');
select throws_ok($$ select nudge((select id from ids where key = 'rel'), 'us', 'x', 'x', '/home', 'x') $$, '42501', null, 'not with the function either');
select throws_ok($$ update nudges set title = 'x' $$, '42501', null, 'or changes what it says');
select lives_ok($$ update nudges set seen_at = now() $$, 'seeing it is fine');
select lives_ok($$ select keep_phone('ExponentPushToken[ben]', '{games}', null, true) $$, 'a phone says where it is');
select throws_ok($$ select * from push_phones $$, '42501', null, 'and nobody can look that up');
select pg_temp.become('a');
select forget_phone('ExponentPushToken[ben]');
reset role;
select is((select user_id from push_phones), '00000000-0000-0000-0000-00000000000b'::uuid, 'another person can''t take it away');
select pg_temp.become('a');
select keep_phone('ExponentPushToken[ben]', '{}', null, true);
reset role;
select is((select user_id from push_phones), '00000000-0000-0000-0000-00000000000a'::uuid, 'a phone goes with whoever signs in on it');
select is((select count(*) from nudges where for_user = '00000000-0000-0000-0000-00000000000c'), 0::bigint, 'a stranger hears nothing');

select pg_temp.become('a');
insert into events (relationship_id, title, event_date) select id, 'Later', '2099-01-01' from ids where key = 'rel';
select lives_ok($$ select delete_my_account() $$, 'an account can still be deleted');
select pg_temp.become('b');
select lives_ok($$ select delete_my_account() $$, 'and the last one too');
reset role;
select is((select count(*) from nudges), 0::bigint, 'then nothing is left');
select * from finish();
rollback;
