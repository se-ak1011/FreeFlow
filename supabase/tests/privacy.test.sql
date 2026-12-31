-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

-- Alice and Ben become partners; Cara is a stranger.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name":"Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"display_name":"Ben"}'),
  ('00000000-0000-0000-0000-00000000000c', 'cara@example.com', '{}');

create function pg_temp.become(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || who, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on function pg_temp.become(text) to authenticated;
create temp table ids (key text primary key, id uuid, code text);
grant all on ids to authenticated;

select is((select display_name from profiles where id = '00000000-0000-0000-0000-00000000000c'), 'cara', 'profile name falls back to the email name');

-- Connecting ------------------------------------------------------------------
select pg_temp.become('a');
insert into ids select 'rel', relationship_id, code from create_invitation();
insert into tasks (relationship_id, title) select id, 'Alice task' from ids where key = 'rel';
select throws_ok($$ select accept_invitation((select code from ids where key = 'rel')) $$, 'own_invitation', 'cannot accept your own invitation');

select pg_temp.become('b');
select is((select count(*) from tasks), 0::bigint, 'nothing is shared before connecting');
-- Ben has already prepared a space of his own, which should come with him.
insert into ids select 'ben_rel', relationship_id, code from create_invitation();
insert into shopping_lists (relationship_id, name) select id, 'Ben list' from ids where key = 'ben_rel';
insert into shopping_items (relationship_id, list_id, name) select relationship_id, id, 'Milk' from shopping_lists;
insert into quick_notes (relationship_id, body) select id, 'Ben prepared note' from ids where key = 'ben_rel';
reset role;
insert into locked_notes (relationship_id, sealed) select id, '' from ids where key = 'ben_rel';
select pg_temp.become('b');
insert into event_tags (relationship_id, name, color) select id, 'Trips', 'green' from ids where key = 'ben_rel';
insert into events (relationship_id, title, event_date, end_date, tag_id) select relationship_id, 'Camping', '2026-01-02', '2026-01-04', id from event_tags;
insert into tasks (relationship_id, title, event_id) select relationship_id, 'Book the campsite', id from events where title = 'Camping';
insert into money_items (relationship_id, direction, title, amount, category, repeats, starts_on)
  select id, 'in', 'Pay', 1000, 'salary', 'monthly', '2026-01-01' from ids where key = 'ben_rel';
insert into businesses (relationship_id, name) select id, 'Ben shop' from ids where key = 'ben_rel';
insert into routine_items (relationship_id, title, starts) select id, 'Breakfast', '08:00' from ids where key = 'ben_rel';
insert into fridge_items (relationship_id, name, picture, level) select id, 'Milk', 'milk', 25 from ids where key = 'ben_rel';
insert into meals (relationship_id, day, title, cook_id) select id, current_date, 'Curry', '00000000-0000-0000-0000-00000000000b' from ids where key = 'ben_rel';
select throws_ok($$ select accept_invitation('WRONGCODE') $$, 'invalid_invitation', 'unknown codes are refused');
select lives_ok($$ select accept_invitation(lower((select code from ids where key = 'rel'))) $$, 'partner can accept');
select is((select count(*) from relationship_members), 2::bigint, 'both are members');
select is((select relationship_id from shopping_items), (select id from ids where key = 'rel'), 'solo space moves into the shared one');
select is((select relationship_id from quick_notes), (select id from ids where key = 'rel'), 'so do shared quick notes');
select is((select relationship_id from routine_items), (select id from ids where key = 'rel'), 'and the routine');
select is((select relationship_id from meals), (select id from ids where key = 'rel'), 'and the meals');
select is((select relationship_id from fridge_items), (select id from ids where key = 'rel'), 'and the fridge');
delete from routine_items;
reset role;
select is((select relationship_id from locked_notes), (select id from ids where key = 'rel'), 'and locked ones');
delete from locked_notes;
select pg_temp.become('b');
select results_eq($$ select relationship_id from money_items union all select relationship_id from businesses $$,
  $$ select id from ids, generate_series(1, 2) where key = 'rel' $$, 'and finances and businesses');
delete from quick_notes; delete from money_items; delete from businesses;
select is((select count(*) from tasks), 2::bigint, 'partner sees shared tasks');
select throws_ok($$ select create_invitation() $$, 'already_connected', 'a couple cannot invite a third person');

select pg_temp.become('c');
select throws_ok($$ select accept_invitation((select code from ids where key = 'rel')) $$, 'invalid_invitation', 'codes work once');
select is((select count(*) from profiles), 1::bigint, 'a stranger sees only their own profile');
select is((select count(*) from relationships) + (select count(*) from relationship_members) + (select count(*) from partner_invitations)
  + (select count(*) from tasks) + (select count(*) from shopping_items), 0::bigint, 'a stranger sees no shared data');
select throws_ok($$ insert into tasks (relationship_id, title) select id, 'x' from ids where key = 'rel' $$, '42501', null, 'a stranger cannot write shared data');
select throws_ok($$ insert into relationship_members (relationship_id, user_id) select id, auth.uid() from ids where key = 'rel' $$, '42501', null, 'nobody can add themselves to a relationship');
select throws_ok($$ select claim_ai_request(auth.uid(), 'x', 1) $$, '42501', null, 'the usage counter is not callable by users');

-- ME stays private --------------------------------------------------------------
select pg_temp.become('a');
insert into journal_entries (body) values ('Alice secret');
insert into reflections (kind, body) values ('emotion', 'Alice feeling');
insert into flow_memory (body) values ('Alice gets tired after four');
insert into flow_talks (kind, title, turns) values ('flow', 'Alice asks Flow', '[{"from":"me","text":"hello"}]');
insert into flow_talks (kind, title, turns) values ('prepare', 'What Alice wants to say', '[{"from":"me","text":"I was not heard"}]');
reset role;
insert into ai_insights (user_id, prompt, result) values ('00000000-0000-0000-0000-00000000000a', 'p', '{}');
insert into interpretations (author_id, relationship_id, direction, message, result)
  select '00000000-0000-0000-0000-00000000000a', id, 'outgoing', 'draft', '{}' from ids where key = 'rel';
select pg_temp.become('b');
select is((select count(*) from journal_entries), 0::bigint, 'partner cannot read the journal');
select is((select count(*) from reflections), 0::bigint, 'partner cannot read reflections');
select is((select count(*) from ai_insights), 0::bigint, 'partner cannot read insights');
select is((select count(*) from flow_memory), 0::bigint, 'partner cannot read what Flow remembers');
select is((select count(*) from flow_talks), 0::bigint, 'nor what is said to Flow');
select throws_ok($$ insert into flow_talks (user_id, kind, title) values ('00000000-0000-0000-0000-00000000000a', 'flow', 'x') $$, '42501', null, 'or say something in their name');
select throws_ok($$ insert into flow_memory (user_id, body) values ('00000000-0000-0000-0000-00000000000a', 'x') $$, '42501', null, 'or make it remember something');
select throws_ok($$ insert into journal_entries (user_id, body) values ('00000000-0000-0000-0000-00000000000a', 'x') $$, '42501', null, 'partner cannot write into the journal');
select is((select count(*) from interpretations), 0::bigint, 'interpretations are private at first');
select pg_temp.become('a');
select throws_ok($$ update interpretations set result = '{"meaning":"forged"}' $$, '42501', null, 'AI output cannot be edited');
update interpretations set shared = true;
select pg_temp.become('b');
select is((select count(*) from interpretations), 1::bigint, 'shared interpretations reach the partner');
select pg_temp.become('a');
select is((select count(*) from journal_entries), 1::bigint, 'the owner still has their journal');
select is((select count(*) from flow_memory), 1::bigint, 'and what Flow remembers');
select is((select count(*) from flow_talks), 2::bigint, 'and the talks with Flow');

-- Communication profiles ----------------------------------------------------------
insert into communication_profiles (communication_style) values ('Direct');
select pg_temp.become('b');
select is((select communication_style from communication_profiles), 'Direct', 'partner can read a profile');
update communication_profiles set communication_style = 'Changed';
select is((select communication_style from communication_profiles), 'Direct', 'partner cannot change it');

-- Answers are revealed together ------------------------------------------------------
insert into check_ins (relationship_id) select id from ids where key = 'rel';
insert into check_in_responses (check_in_id, relationship_id, feeling, heard, supported, difficulties, submitted_at)
  select id, relationship_id, 2, 2, 2, 'Ben answer', now() from check_ins;
insert into conversations (relationship_id, title, questions) select id, 'Money', '["Q1"]' from ids where key = 'rel';
insert into conversation_responses (conversation_id, relationship_id, answers, submitted_at)
  select id, relationship_id, '["Ben says"]', now() from conversations;
update check_in_responses set difficulties = 'Rewritten';
select is((select difficulties from check_in_responses), 'Ben answer', 'submitted answers are locked');
select throws_ok($$ update conversations set summary = '{}' $$, '42501', null, 'conversation summaries cannot be forged');

select pg_temp.become('a');
select is((select count(*) from check_in_responses) + (select count(*) from conversation_responses), 0::bigint, 'answers are hidden until you have submitted yours');
select is((select count(*) from submission_status()), 2::bigint, 'but you can see that your partner has submitted');
insert into check_in_responses (check_in_id, relationship_id) select id, relationship_id from check_ins;
select is((select count(*) from check_in_responses), 1::bigint, 'a draft does not unlock them');
update check_in_responses set feeling = 4, heard = 4, supported = 4, submitted_at = now() where user_id = auth.uid();
select is((select count(*) from check_in_responses), 2::bigint, 'submitting unlocks both');
delete from check_ins;
select is((select count(*) from check_ins), 1::bigint, 'a check-in with answers cannot be deleted');

select throws_ok($$ insert into tasks (relationship_id, title, assigned_to) select id, 'x', '00000000-0000-0000-0000-00000000000c' from ids where key = 'rel' $$, '23503', null, 'tasks can only go to one of the two partners');

-- Quick notes -----------------------------------------------------------------------
select pg_temp.become('a');
insert into quick_notes (owner_id, body) values (auth.uid(), 'Alice private note');
insert into quick_notes (relationship_id, body) select id, 'Alice shared note' from ids where key = 'rel';
select throws_ok($$ insert into quick_notes (owner_id, body) values ('00000000-0000-0000-0000-00000000000b', 'x') $$, '42501', null, 'cannot write into someone else''s private notes');
select throws_ok($$ insert into quick_notes (owner_id, relationship_id, body) select auth.uid(), id, 'x' from ids where key = 'rel' $$, '23514', null, 'a note is private or shared, never both');
select throws_ok($$ update quick_notes set created_by = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'the writer of a note cannot be changed');
select pg_temp.become('b');
select results_eq($$ select body from quick_notes $$, $$ values ('Alice shared note') $$, 'the partner sees only shared quick notes');
select pg_temp.become('c');
select is((select count(*) from quick_notes), 0::bigint, 'a stranger sees no quick notes');
select throws_ok($$ insert into quick_notes (relationship_id, body) select id, 'x' from ids where key = 'rel' $$, '42501', null, 'a stranger cannot add shared quick notes');
select pg_temp.become('a');
update quick_notes set owner_id = auth.uid(), relationship_id = null where body = 'Alice shared note';
select pg_temp.become('b');
select is((select count(*) from quick_notes), 0::bigint, 'making a note private hides it from the partner');
select pg_temp.become('a');
update quick_notes set owner_id = null, relationship_id = (select id from ids where key = 'rel') where body = 'Alice shared note';

-- Finances, businesses and looks -----------------------------------------------------
select pg_temp.become('a');
insert into money_items (relationship_id, direction, title, amount, category, repeats, starts_on)
  select id, 'out', 'Films', 10.99, 'subscription', 'monthly', '2026-01-31' from ids where key = 'rel';
insert into personal_settings (palette) values ('ocean');
insert into energy_days (day, level, symptoms) values (current_date, 1, '{Pain}');
insert into energy_plan (day, title) values (current_date, 'Shower');
insert into mornings (day, up, felt) values (current_date, '09:40', 'poorly');
insert into energy_tags (kind, message, until) values ('flare', 'Dinner?', current_date);
insert into event_tags (relationship_id, name, color) select id, 'Health', 'teal' from ids where key = 'rel';
insert into events (relationship_id, title, event_date, tag_id, repeats) select relationship_id, 'Dentist', '2026-01-01', id, 'yearly' from event_tags where name = 'Health';
insert into money_pots (relationship_id, kind, title, balance) select id, 'savings', 'Deposit', 500 from ids where key = 'rel';
insert into money_steps (relationship_id, step) select id, 'will' from ids where key = 'rel';
insert into businesses (owner_id, name) values (auth.uid(), 'Alice secret shop');
insert into businesses (relationship_id, name) select id, 'Joint shop' from ids where key = 'rel';
insert into business_tasks (business_id, title) select id, 'For ' || name from businesses;
insert into business_events (business_id, title, event_date) select id, 'For ' || name, current_date from businesses;
insert into business_entries (business_id, direction, title, amount, happened_on, category, receipt_path)
  select id, 'out', 'For ' || name, 5, '2026-01-01', 'other', id || '/a.jpg' from businesses;
insert into storage.objects (bucket_id, name) select 'receipts', id || '/a.jpg' from businesses;
insert into business_photos (business_id, path, caption) select id, id || '/p.jpg', 'For ' || name from businesses;
insert into business_pages (business_id, part, body) select id, 'idea', 'Plan of ' || name from businesses;
insert into business_pages (business_id, title, body, sources) select id, 'Prices', 'About £20', '[{"title": "A shop", "url": "https://example.com"}]' from businesses;
select throws_ok($$ insert into business_pages (business_id, part, body) select id, 'idea', 'Again' from businesses $$, '23505', null, 'a plan has each part once');
select lives_ok($$ update businesses set logo_path = id || '/logo.png', logo_dark = true $$, 'a business gets a logo');
select throws_ok($$ update businesses set logo_path = gen_random_uuid() || '/logo.png' $$, '23514', null, 'but not out of the folder of another');
select throws_ok($$ insert into business_photos (business_id, path) select id, gen_random_uuid() || '/p.jpg' from businesses $$, '23514', null, 'and neither do photos');
insert into storage.objects (bucket_id, name) values ('backgrounds', auth.uid() || '/a.jpg');
insert into ids select 'secret_shop', id from businesses where name = 'Alice secret shop';
insert into ids select 'joint_shop', id from businesses where name = 'Joint shop';
select throws_ok($$ insert into businesses (owner_id, name) values ('00000000-0000-0000-0000-00000000000b', 'x') $$, '42501', null, 'cannot create a business for someone else');
select throws_ok($$ update business_entries set receipt_path = 'elsewhere/a.jpg' $$, '23514', null, 'a receipt stays in the folder of its business');
select pg_temp.become('b');
select is((select title from money_items), 'Films', 'finances are shared');
select is((select count(*) from personal_settings), 0::bigint, 'looks are personal');
select is((select count(*) from event_tags) + (select count(*) from money_pots) + (select count(*) from money_steps), 4::bigint, 'tags and money plans are shared, also those someone brought along');
select is((select e.title from tasks t join events e on e.id = t.event_id), 'Camping', 'a task knows the event it is for');
select is((select count(*) from events e join event_tags t on t.id = e.tag_id), 2::bigint, 'events keep their tag when spaces join');
select is((select count(*) from energy_days) + (select count(*) from energy_plan), 0::bigint, 'the partner cannot see energy, symptoms or plans');
select is((select count(*) from mornings), 0::bigint, 'nor when they got up and how they felt');
select throws_ok($$ insert into mornings (user_id, day, up) values ('00000000-0000-0000-0000-00000000000a', current_date - 1, '07:00') $$, '42501', null, 'nor write that for them');
select is(day_started((select id from ids where key = 'rel'), current_date), '09:40'::time, 'the kids'' routine follows the parent who is up first');
select results_eq($$ select message from energy_tags $$, $$ values ('Dinner?') $$, 'but sees a tag that was put on');
update energy_tags set message = 'changed'; delete from energy_tags;
select results_eq($$ select message from energy_tags $$, $$ values ('Dinner?') $$, 'and cannot change it');
select throws_ok($$ insert into energy_tags (user_id, kind, until) values ('00000000-0000-0000-0000-00000000000a', 'low', current_date) $$, '42501', null, 'nor put one on for someone else');
select results_eq($$ select name from businesses order by name $$, $$ values ('Alice secret shop'), ('Joint shop') $$, 'the partner sees every business');
select is((select count(*) from business_tasks) + (select count(*) from business_entries), 4::bigint, 'and what is inside');
select is((select count(*) from business_events) + (select count(*) from business_photos), 4::bigint, 'and what is planned, and the photos');
select is((select count(*) from business_pages), 4::bigint, 'and the plan and research');
update business_pages set body = 'Changed'; delete from business_pages where body <> 'Changed';
select results_eq($$ select b.name, count(*) from business_pages p join businesses b on b.id = p.business_id where p.body = 'Changed' group by b.name $$, $$ values ('Joint shop', 2::bigint) $$, 'the plan of the other cannot be changed');
select is((select count(*) from business_pages), 4::bigint, 'nor removed');
select throws_ok($$ insert into business_pages (business_id, body) select id, 'x' from ids where key = 'secret_shop' $$, '42501', null, 'nor added to');
update businesses set name = 'Taken over' where id = (select id from ids where key = 'secret_shop');
update businesses set owner_id = auth.uid() where id = (select id from ids where key = 'secret_shop');
delete from businesses where id = (select id from ids where key = 'secret_shop');
update business_tasks set title = 'Changed', completed_at = now(); update business_entries set title = 'Changed'; update business_events set title = 'Changed'; update business_photos set caption = 'Changed';
select is((select string_agg(title, ',') from (select title from business_tasks union all select title from business_entries union all select title from business_events union all select caption from business_photos) x where title <> 'Changed'),
  'For Alice secret shop,For Alice secret shop,For Alice secret shop,For Alice secret shop', 'but changes nothing in one that belongs to the other');
update business_tasks set title = 'For Joint shop', completed_at = null where title = 'Changed'; update business_entries set title = 'For Joint shop' where title = 'Changed'; update business_events set title = 'For Joint shop' where title = 'Changed'; update business_photos set caption = 'For Joint shop' where caption = 'Changed';
delete from business_tasks where business_id = (select id from ids where key = 'secret_shop'); delete from business_entries where business_id = (select id from ids where key = 'secret_shop');
delete from business_events where business_id = (select id from ids where key = 'secret_shop'); delete from business_photos where business_id = (select id from ids where key = 'secret_shop');
select is((select count(*) from business_tasks) + (select count(*) from business_entries) + (select count(*) from business_events) + (select count(*) from business_photos), 8::bigint, 'and removes nothing');
select results_eq($$ select name, owner_id from businesses where id = (select id from ids where key = 'secret_shop') $$, $$ values ('Alice secret shop', '00000000-0000-0000-0000-00000000000a'::uuid) $$, 'nor the business itself');
select throws_ok($$ insert into business_entries (business_id, direction, title, amount, happened_on, category) select id, 'in', 'x', 5, current_date, 'sales' from ids where key = 'secret_shop' $$, '42501', null, 'and adds no money to it');
select throws_ok($$ update business_tasks set business_id = (select id from ids where key = 'secret_shop') where title = 'For Joint shop' $$, null, null, 'nor moves a to-do into it');
select throws_ok($$ insert into business_events (business_id, title, event_date) select id, 'x', current_date from ids where key = 'secret_shop' $$, '42501', null, 'and plans nothing in one of the other');
select throws_ok($$ insert into business_photos (business_id, path) select id, id || '/x.jpg' from ids where key = 'secret_shop' $$, '42501', null, 'and adds no photos');
select ok(is_our_channel((select 'couple:' || id from ids where key = 'rel')), 'both hear when something changes');
select ok(not is_our_channel((select 'couple:' || id from ids where key = 'ben_rel')) and not is_our_channel('couple:') and is_our_channel(null) is not true, 'but nothing of a space they left');
select is((select count(*) from storage.objects) - (select count(*) from storage.objects where bucket_id = 'receipts'), 0::bigint, 'no backgrounds');
select is((select count(*) from storage.objects), 2::bigint, 'and the receipts of every business');
update storage.objects set name = name || 'x' where name like (select id from ids where key = 'secret_shop') || '/%';
select is((select count(*) from storage.objects where name like '%/a.jpg'), 2::bigint, 'without changing them');
select lives_ok($$ update business_tasks set due_on = current_date + 30, limit_from = current_date, start_urgency = 'orange', description = 'Call first' $$, 'to-dos get a time limit');
select lives_ok($$ insert into business_tasks (business_id, title, event_id) select business_id, 'Price tags', id from business_events where title = 'For Joint shop' $$, 'to-dos can be for something a business planned');
delete from business_tasks where title = 'Price tags';
select throws_ok($$ insert into business_tasks (business_id, title) select id, 'x' from ids where key = 'secret_shop' $$, '42501', null, 'cannot add to a business of the partner');
select throws_ok($$ insert into storage.objects (bucket_id, name) select 'receipts', id || '/b.jpg' from ids where key = 'secret_shop' $$, '42501', null, 'nor store a receipt there');
select pg_temp.become('c');
select is((select count(*) from event_tags) + (select count(*) from money_pots) + (select count(*) from money_steps), 0::bigint, 'a stranger sees no tags or money plans');
select ok(not is_our_channel((select 'couple:' || id from ids where key = 'rel')), 'a stranger does not hear a couple');
select is((select count(*) from business_events), 0::bigint, 'or see what a business has planned');
select is((select count(*) from business_photos) + (select count(*) from business_pages), 0::bigint, 'or see photos or the plan of a business');
select is((select count(*) from money_items) + (select count(*) from businesses) + (select count(*) from business_tasks)
  + (select count(*) from business_entries) + (select count(*) from storage.objects), 0::bigint, 'a stranger sees none of it');

-- Voice notes, the kids and what is new ------------------------------------------------
select pg_temp.become('a');
insert into storage.objects (bucket_id, name) values
  ('voice', '00000000-0000-0000-0000-00000000000a/private.wav'), ('voice', '00000000-0000-0000-0000-00000000000a/shared.wav'),
  ('voice', '00000000-0000-0000-0000-00000000000a/journal.wav'), ('kids', '00000000-0000-0000-0000-00000000000a/beach.mp4');
insert into quick_notes (owner_id, body, voice_path) values ('00000000-0000-0000-0000-00000000000a', 'Secret voice', '00000000-0000-0000-0000-00000000000a/private.wav');
insert into journal_entries (body, voice_path) values ('Said to my journal', '00000000-0000-0000-0000-00000000000a/journal.wav');
insert into tasks (relationship_id, title, completed_at, completed_by, outcome, urgency, outcome_voice_path)
  select id, 'Appointment', now(), '00000000-0000-0000-0000-00000000000a', 'All fine', 'green', '00000000-0000-0000-0000-00000000000a/shared.wav' from ids where key = 'rel';
insert into children (relationship_id, name) select id, 'Robin' from ids where key = 'rel';
insert into kid_items (relationship_id, kind, path) select id, 'video', '00000000-0000-0000-0000-00000000000a/beach.mp4' from ids where key = 'rel';
insert into kid_progress (child_id, relationship_id, activity, score, total) select id, relationship_id, 'coins', 4, 5 from children;
insert into seen (item_id) select id from tasks limit 1;
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('voice', '00000000-0000-0000-0000-00000000000b/x.wav') $$, '42501', null, 'files go in your own folder');
select throws_ok($$ insert into tasks (relationship_id, title, completed_by) select id, 'x', '00000000-0000-0000-0000-00000000000c' from ids where key = 'rel' $$, '23503', null, 'only the two of you can have done a task');
select pg_temp.become('b');
select results_eq($$ select name from storage.objects where bucket_id = 'voice' $$, $$ values ('00000000-0000-0000-0000-00000000000a/shared.wav') $$, 'a partner hears shared voice notes, never private ones');
select is((select count(*) from storage.objects where bucket_id = 'kids') + (select count(*) from children) + (select count(*) from kid_items) + (select count(*) from kid_progress), 4::bigint, 'both parents see the kids space');
select is((select count(*) from seen), 0::bigint, 'nobody sees what the other one has read');
select throws_ok($$ insert into quick_notes (owner_id, body, voice_path) values ('00000000-0000-0000-0000-00000000000b', 'x', '00000000-0000-0000-0000-00000000000a/private.wav') $$, 'not_your_file', 'naming a file does not open it');
select throws_ok($$ update tasks set voice_path = '00000000-0000-0000-0000-00000000000a/private.wav' $$, 'not_your_file', 'nor does changing a row');
select lives_ok($$ update tasks set outcome = 'All fine, back in May' where title = 'Appointment' $$, 'a partner can add to a task with a voice note');
select pg_temp.become('c');
select is((select count(*) from storage.objects) + (select count(*) from children) + (select count(*) from kid_items) + (select count(*) from kid_progress), 0::bigint, 'a stranger sees nothing of it');
select pg_temp.become('a');
delete from kid_progress; delete from kid_items; delete from children; delete from tasks where title = 'Appointment'; delete from quick_notes where body = 'Secret voice';
select pg_temp.become('b');
select is((select count(*) from storage.objects where bucket_id in ('voice', 'kids')), 0::bigint, 'what is no longer shared can''t be opened any more');

-- Wishes ----------------------------------------------------------------------------
select pg_temp.become('a');
insert into wishes (relationship_id, title, price) select id, 'Bike', 300 from ids where key = 'rel';
update relationships set wish_saved = 350, wish_saved_on = current_date;
select pg_temp.become('c');
select is((select count(*) from wishes), 0::bigint, 'a stranger sees no wishes');
select pg_temp.become('b');
select lives_ok($$select buy_wish(id, 350, current_date) from wishes$$, 'a partner can say it was bought');
select is((select wish_saved from relationships), 50::numeric, 'the price comes off what was put aside');
select buy_wish(id, 50, current_date) from wishes;
select is((select wish_saved from relationships), 50::numeric, 'only once');
delete from wishes;

-- Points and a child's own tablet ----------------------------------------------------
select pg_temp.become('a');
insert into children (relationship_id, name) select id, n from ids, unnest(array['Robin', 'Sam']) n where key = 'rel';
insert into kid_jobs (relationship_id, title, points) select id, 'Lay the table', 5 from ids where key = 'rel';
insert into kid_wishes (relationship_id, child_id, title, cost) select relationship_id, id, 'Book', 8 from children;
insert into ids select 'code', c.id, x.code from children c, create_child_code(c.id) x where c.name = 'Robin';
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000d', 'tablet-1@child.invalid');
select ok(check_child_code((select code from ids where key = 'code')), 'the code is known');
select ok(claim_child_code((select code from ids where key = 'code'), '00000000-0000-0000-0000-00000000000d'), 'the code connects a tablet');
select ok(not claim_child_code((select code from ids where key = 'code'), '00000000-0000-0000-0000-00000000000c'), 'and works once');

select pg_temp.become('d');
select throws_ok($$ select check_child_code('ABCDEFGH') $$, '42501', null, 'codes can only be checked by the server');
select is((select string_agg(name, ',') from children), 'Robin', 'a tablet sees its own child');
select is((select count(*) from tasks) + (select count(*) from money_items) + (select count(*) from events) + (select count(*) from quick_notes) + (select count(*) from relationships)
  + (select count(*) from relationship_members) + (select count(*) from household_notes) + (select count(*) from wishes) + (select count(*) from profiles where id <> auth.uid()), 0::bigint, 'and nothing of the parents');
select throws_ok($$ select create_invitation() $$, 'not_allowed', 'a tablet cannot start a couple');
select throws_ok($$ select create_child_code((select id from ids where key = 'code')) $$, 'not_allowed', 'nor connect other tablets');
select did_job(j.id, c.id, now() - interval '1 hour') from kid_jobs j, children c;
select did_job(j.id, c.id, now() - interval '1 hour') from kid_jobs j, children c;
select is((select count(*) from kid_points), 1::bigint, 'a job counts once a day');
update kid_points set approved_at = now();
select is((select points from kid_balances), 0, 'and not before a parent said yes');
select throws_ok($$ insert into kid_points (relationship_id, child_id, title, points) select relationship_id, id, 'x', 900 from children $$, '42501', null, 'a tablet cannot give itself points');
select throws_ok($$ insert into kid_wishes (relationship_id, child_id, title, cost) select relationship_id, id, 'x', 1 from children $$, '42501', null, 'nor choose a price');
insert into kid_wishes (relationship_id, child_id, title) select relationship_id, id, 'Dinosaur' from children;
update kid_wishes set cost = 1;
select ask_for_wish(id) from kid_wishes where title = 'Book';
select is((select count(*) from kid_wishes where asked_at is not null or cost = 1), 0::bigint, 'a wish needs enough points');

select pg_temp.become('b');
select is((select count(*) from kid_wishes), 3::bigint, 'the other parent sees the wishes');
update kid_points set approved_at = now();
insert into kid_points (relationship_id, child_id, title, points, approved_at) select relationship_id, id, 'Extra', 4, now() from children where name = 'Robin';
select pg_temp.become('d');
select is((select points from kid_balances), 9, 'approved points count');
select ask_for_wish(id) from kid_wishes where title = 'Book';
select give_wish(id) from kid_wishes where title = 'Book';
select is((select count(*) from kid_wishes where asked_at is not null and got_at is null), 1::bigint, 'a child can ask but not hand it over');
select pg_temp.become('a');
select give_wish(w.id) from kid_wishes w join children c on c.id = child_id where w.title = 'Book' and c.name = 'Robin';
select is((select string_agg(points::text, ',' order by points) from kid_balances), '0,1', 'the points are used up');
select throws_ok($$ select give_wish(w.id) from kid_wishes w join children c on c.id = child_id where w.title = 'Book' and c.name = 'Sam' $$, 'not_enough_points', 'never more than there are');
select pg_temp.become('c');
select is((select count(*) from kid_jobs) + (select count(*) from kid_wishes) + (select count(*) from kid_points) + (select count(*) from child_devices) + (select count(*) from kid_balances), 0::bigint, 'a stranger sees nothing of it');
select throws_ok($$ select did_job((select id from ids where key = 'rel'), (select id from ids where key = 'code'), now()) $$, 'not_allowed', 'nor can act on it');

-- Meals
select is((select count(*) from meals), 0::bigint, 'a stranger sees no meals');
select throws_ok($$ insert into meals (relationship_id, day, title) select id, current_date, 'x' from ids where key = 'rel' $$, '42501', null, 'nor adds one');
select pg_temp.become('d');
select is((select count(*) from meals), 0::bigint, 'nor does the tablet of a child');
select pg_temp.become('a');
update meals set easy = true;
select is((select title from meals where easy), 'Curry', 'both of you change them');
select throws_ok($$ update meals set cook_id = '00000000-0000-0000-0000-00000000000c' $$, '23503', null, 'only the two of you cook');

-- The fridge, and what is in the account
select pg_temp.become('a');
select lives_ok($$ update relationships set balance = -12.5, balance_on = current_date $$, 'either of you fills in what is in the account');
select throws_ok($$ update relationships set balance_on = null $$, '23514', null, 'an amount always has its day');
update shopping_items set purchased_at = now() where name = 'Milk';
select results_eq($$ select level::int, level_before::int from fridge_items $$, $$ values (100, 25) $$, 'what is bought is full again');
update shopping_items set purchased_at = null where name = 'Milk';
select results_eq($$ select level::int, level_before::int from fridge_items $$, $$ values (25, null::int) $$, 'and as it was when it was a mistake');
select pg_temp.become('b');
select is((select balance from relationships), -12.5, 'the other one sees what is in the account');
select throws_ok($$ update fridge_items set level = 101 $$, '23514', null, 'nothing is fuller than full');
select pg_temp.become('c');
select is((select count(*) from fridge_items) + (select count(*) from relationships where balance is not null), 0::bigint, 'a stranger sees neither');
select throws_ok($$ insert into fridge_items (relationship_id, name) select id, 'x' from ids where key = 'rel' $$, '42501', null, 'nor puts anything in the fridge');
select pg_temp.become('d');
select is((select count(*) from fridge_items) + (select count(*) from relationships where balance is not null), 0::bigint, 'nor does the tablet of a child');
reset role;

-- The kitchen counts down, and the shopping list fills itself
select pg_temp.become('a');
insert into fridge_items (relationship_id, name, picture, place, pack, staple) select id, 'Eggs', 'eggs', 'door', 6, true from ids where key = 'rel';
insert into meals (relationship_id, day, title, ingredients) select id, current_date, 'Omelette', '{"4 eggs"}' from ids where key = 'rel';
create temp table omelette as select m.id as meal, f.id as eggs from meals m, fridge_items f where m.title = 'Omelette' and f.name = 'Eggs';
grant select on omelette to authenticated;
select settle_kitchen(jsonb_build_array(jsonb_build_object('meal', meal, 'takes', jsonb_build_array(jsonb_build_object('item', eggs, 'uses', 4)))), '[]') from omelette;
select is((select level::int from fridge_items where name = 'Eggs'), 33, 'a meal takes what it needs');
select is((select count(*) from shopping_items where name = 'Eggs'), 0::bigint, 'two eggs are still enough');
select pg_temp.become('b');
select settle_kitchen(jsonb_build_array(jsonb_build_object('meal', meal, 'takes', jsonb_build_array(jsonb_build_object('item', eggs, 'uses', 4)))), jsonb_build_array(jsonb_build_object('meal', meal, 'buy', jsonb_build_array('Chives')))) from omelette;
select is((select level::int from fridge_items where name = 'Eggs'), 33, 'and only once, whichever phone comes first');
select is((select why from shopping_items where name = 'Chives'), 'Omelette', 'what a meal needs is on the list, with the meal');
update fridge_items set level = 17 where name = 'Eggs';
update fridge_items set level = 0 where name = 'Eggs';
select results_eq($$ select why from shopping_items where name = 'Eggs' $$, $$ values (''::text) $$, 'what runs low is on the list, once');
update fridge_items set level = 100 where name = 'Eggs';
select is((select count(*) from shopping_items where name = 'Eggs'), 0::bigint, 'and off it when there is enough after all');
update fridge_items set level = 0 where name = 'Eggs';
update shopping_items set purchased_at = now() where name = 'Eggs';
select is((select level::int from fridge_items where name = 'Eggs'), 100, 'what is bought is full again, whoever put it on the list');
select pg_temp.become('c');
select settle_kitchen(jsonb_build_array(jsonb_build_object('meal', meal, 'takes', jsonb_build_array(jsonb_build_object('item', eggs, 'uses', 1)))), '[]') from omelette;
select throws_ok($$ select put_on_list((select id from ids where key = 'rel'), 'x', '') $$, '42501', null, 'a stranger puts nothing on the list');
select pg_temp.become('a');
select is((select level::int from fridge_items where name = 'Eggs'), 100, 'nor takes anything from the kitchen');
reset role;

-- What someone keeps to themselves
select pg_temp.become('a');
insert into tasks (relationship_id, title, assigned_to, private_to) select id, t, '00000000-0000-0000-0000-00000000000a', case when t = 'Take meds' then '00000000-0000-0000-0000-00000000000a'::uuid end from ids, unnest(array['Take meds', 'Have a bath']) t where key = 'rel';
insert into ids select 'meds', id from tasks where title = 'Take meds';
insert into task_steps (relationship_id, task_id, title) select r.id, m.id, 'With water' from ids r, ids m where r.key = 'rel' and m.key = 'meds';
insert into day_marks (relationship_id, day, item_id, state) select r.id, current_date, m.id, 'today' from ids r, ids m where r.key = 'rel' and m.key = 'meds';
insert into activities (relationship_id, kind, item_id, title, day, started_at) select r.id, 'task', m.id, 'Take meds', current_date, now() from ids r, ids m where r.key = 'rel' and m.key = 'meds';
insert into routine_items (relationship_id, title, starts, private_to) select id, 'Eat warm', '18:00', '00000000-0000-0000-0000-00000000000a' from ids where key = 'rel';
select throws_ok($$ update routine_items set for_kids = true where title = 'Eat warm' $$, '23514', null, 'the kids are never told what is private');
select throws_ok($$ insert into tasks (relationship_id, title, assigned_to, private_to, created_by) select id, 'x', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b' from ids where key = 'rel' $$, '42501', null, 'nobody hides something with the other one');
select pg_temp.become('b');
select is((select string_agg(title, ',') from tasks where title in ('Take meds', 'Have a bath')), 'Have a bath', 'the partner sees the bath and not the meds');
select is((select count(*) from task_steps where title = 'With water') + (select count(*) from day_marks where item_id = (select id from ids where key = 'meds')) + (select count(*) from activities where title = 'Take meds') + (select count(*) from routine_items where title = 'Eat warm'), 0::bigint, 'nor anything that belongs to it');
update tasks set private_to = null, title = 'Seen' where title = 'Take meds';
select throws_ok($$ insert into task_steps (relationship_id, task_id, title) select r.id, m.id, 'x' from ids r, ids m where r.key = 'rel' and m.key = 'meds' $$, '42501', null, 'or adds to it');
update tasks set assigned_to = '00000000-0000-0000-0000-00000000000b', private_to = '00000000-0000-0000-0000-00000000000b' where title = 'Have a bath';
select is((select private_to from tasks where title = 'Have a bath'), null, 'what the other one wrote down cannot be hidden from them');
select pg_temp.become('a');
select is((select count(*) from tasks where title in ('Take meds', 'Have a bath')), 2::bigint, 'it is all still there');
update tasks set assigned_to = null where title = 'Take meds';
select is((select private_to from tasks where title = 'Take meds'), null, 'for either of them means that both see it');
delete from activities; delete from tasks where title in ('Take meds', 'Have a bath'); delete from routine_items where title = 'Eat warm'; delete from day_marks;
reset role;

-- The routine and what a child would like to do
select pg_temp.become('a');
insert into routine_items (relationship_id, title, starts, for_kids, child_id) select c.relationship_id, 'Teeth ' || c.name, '19:30', true, c.id from children c;
insert into routine_items (relationship_id, title, starts, for_kids) select id, t, '18:00', t = 'Dinner' from ids, unnest(array['Dinner', 'Our time']) t where key = 'rel';
insert into events (relationship_id, title, event_date, start_time, assigned_to) select i.id, t, current_date, '10:00', case when t = 'Mine' then '00000000-0000-0000-0000-00000000000a'::uuid end from ids i, unnest(array['Secret trip', 'Mine']) t where key = 'rel';
insert into day_marks (relationship_id, day, item_id, state) select relationship_id, current_date, id, 'done' from routine_items where title = 'Dinner';
insert into ids select 'sam', id from children where name = 'Sam';
select pg_temp.become('d');
select is((select string_agg(title, ',' order by title) from routine_items), 'Dinner,Teeth Robin', 'a tablet sees the routine of its own child and nothing else of it');
select is((select count(*) from day_marks), 1::bigint, 'and what changed today');
select is((select count(*) from busy_times((select relationship_id from children))), 1::bigint, 'it knows when everybody is busy');
select is((select count(*) from events), 0::bigint, 'but not with what');
insert into kid_wants (relationship_id, child_id, title, day) select relationship_id, id, t, current_date from children, unnest(array['Park', 'Zoo']) t;
delete from kid_wants where title = 'Zoo';
select is((select string_agg(title, ',') from kid_wants), 'Park', 'a child can ask, and take it back');
select throws_ok($$ insert into kid_wants (relationship_id, child_id, title, day, answer) select relationship_id, id, 'x', current_date, 'yes' from children $$, '42501', null, 'but not say yes to itself');
select throws_ok($$ insert into kid_wants (relationship_id, child_id, title, day) select relationship_id, (select id from ids where key = 'sam'), 'x', current_date from children $$, '42501', null, 'nor ask for another child');
select throws_ok($$ insert into routine_items (relationship_id, title, starts) select relationship_id, 'x', '10:00' from children $$, '42501', null, 'nor change the routine');
select throws_ok($$ insert into day_marks (relationship_id, day, item_id) select relationship_id, current_date, id from children $$, '42501', null, 'nor the day');
update kid_wants set answer = 'yes'; update children set age = 'older', sounds = true;
delete from kid_wishes where title = 'Dinosaur' and cost is null;
select is((select count(*) from kid_wishes where title = 'Dinosaur'), 0::bigint, 'a wish without a price can be taken back');
select pg_temp.become('b');
select is((select count(*) from kid_wants where answer is not null) + (select count(*) from children where sounds), 0::bigint, 'only parents answer and change the space');
update kid_wants set answer = 'yes', at = '15:00';
select pg_temp.become('d');
delete from kid_wants;
select is((select count(*) from kid_wants), 1::bigint, 'after an answer it stays');
select pg_temp.become('c');
select is((select count(*) from kid_wants) + (select count(*) from routine_items) + (select count(*) from day_marks) + (select count(*) from busy_times((select id from ids where key = 'rel'))), 0::bigint, 'a stranger sees nothing of the day');
select throws_ok($$ insert into day_marks (relationship_id, day, item_id) select id, current_date, id from ids where key = 'rel' $$, '42501', null, 'nor changes it');
select pg_temp.become('a');
delete from events where title in ('Secret trip', 'Mine'); delete from routine_items; delete from day_marks;

select pg_temp.become('a');
delete from child_devices;
reset role;
select is((select count(*) from auth.users where email like 'tablet-%'), 0::bigint, 'disconnecting a tablet removes its account');
select pg_temp.become('a');
delete from children; delete from kid_jobs;
reset role;

-- Locked notes ----------------------------------------------------------------------
reset role;
update auth.users set encrypted_password = extensions.crypt('password-' || left(email, 1), extensions.gen_salt('bf', 4)) where email in ('alice@example.com', 'ben@example.com', 'cara@example.com');
select pg_temp.become('a');
select is(open_locked_notes('1234') ->> 'error', 'no_pin', 'nothing opens before there is a PIN');
select is(set_locked_pin('wrong', '1234') ->> 'error', 'wrong_password', 'choosing one takes the password');
select is(set_locked_pin_by_email('1234') ->> 'error', 'code_needed', 'or a code from an email');
select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb || jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', 'otp', 'timestamp', extract(epoch from now() - interval '11 minutes')::bigint))))::text, true);
select is(set_locked_pin_by_email('1234') ->> 'error', 'code_needed', 'typed just now, not long ago');
select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb || jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint))))::text, true);
select is(set_locked_pin_by_email('1234') ->> 'error', 'code_needed', 'and not another way of signing in');
select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb || jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', 'otp', 'timestamp', extract(epoch from now())::bigint))))::text, true);
select is(set_locked_pin_by_email('4321') -> 'notes', '[]', 'with a fresh one it opens');
select is(set_locked_pin('password-a', '1234') -> 'notes', '[]', 'and so it does with the password');
select throws_ok($$ select set_locked_pin('password-a', '12') $$, 'invalid_pin', 'it has four digits');
select is(jsonb_array_length(save_locked_note('1234', null, 'Bank', 'Hush-hush 1', false) -> 'notes'), 1, 'a private note');
select is(jsonb_array_length(save_locked_note('1234', null, 'Wi-Fi', 'Hush-hush 2', true) -> 'notes'), 2, 'and a shared one');
select is(save_locked_note('9999', null, 'x', '', false) ->> 'error', 'wrong_pin', 'writing takes the PIN too');
select throws_ok($$ select * from locked_notes $$, '42501', null, 'the table itself is closed');
select throws_ok($$ select * from locked_tries $$, '42501', null, 'so is the one with the PINs');
select throws_ok($$ select unsealed_notes() $$, '42501', null, 'and there is no way around the PIN');
select throws_ok($$ select locked_refusal('pin', '1234') $$, '42501', null, 'the check is not for the app either');
reset role;
select is((select count(*) from locked_notes where encode(sealed, 'escape') like '%Hush%' or encode(sealed, 'escape') like '%Bank%'), 0::bigint, 'what is stored cannot be read');
select isnt((select pin_hash from locked_tries where pin_hash is not null), '1234', 'nor can the PIN');
insert into ids select 'wifi', id from locked_notes where relationship_id is not null;
insert into ids select 'bank', id from locked_notes where owner_id is not null;

select pg_temp.become('b');
select is(open_locked_notes('1234') ->> 'error', 'no_pin', 'a PIN is for one person');
select is(set_locked_pin('password-b', '5678') -> 'notes' -> 0 ->> 'body', 'Hush-hush 2', 'the partner opens the shared one with their own');
select is(jsonb_array_length(open_locked_notes('5678') -> 'notes'), 1, 'and never sees the private one');
select throws_ok($$ select save_locked_note('5678', (select id from ids where key = 'wifi'), 'Mine now', '', false) $$, 'not_allowed', 'nor takes a shared one away');
select throws_ok($$ select save_locked_note('5678', (select id from ids where key = 'bank'), 'x', '', true) $$, 'not_allowed', 'or changes a private one');
select is(jsonb_array_length(delete_locked_note('5678', (select id from ids where key = 'bank')) -> 'notes'), 1, 'or deletes it');

-- While testing, a PIN is only typed twice
select is(choose_pin('8765') -> 'notes' -> 0 ->> 'body', 'Hush-hush 2', 'while testing, a new PIN needs nothing else');
select is(open_locked_notes('5678') ->> 'error', 'wrong_pin', 'and the old one is gone');
select throws_ok($$ select choose_pin('87a5') $$, 'invalid_pin', 'it still has four digits');
select is(jsonb_array_length(choose_pin('5678') -> 'notes'), 1, 'it only opens what is theirs');

select pg_temp.become('c');
select is(set_locked_pin('password-c', '1111') -> 'notes', '[]', 'a stranger opens an empty notepad');
select is((select string_agg(open_locked_notes('0000') ->> 'error', ',') from generate_series(1, 5)), 'wrong_pin,wrong_pin,wrong_pin,wrong_pin,wrong_pin', 'five wrong tries');
select is(open_locked_notes('1111') ->> 'error', 'too_many_tries', 'then even the right PIN waits');
select is(set_locked_pin('password-c', '2222') -> 'notes', '[]', 'the password still gets you in');

select pg_temp.become('a');
select is(jsonb_array_length(open_locked_notes('1234') -> 'notes'), 2, 'both are still there');

-- Leaving ---------------------------------------------------------------------------
-- Bridges: nobody reads the other's words, or can tell whether there are any ---------------------------
select pg_temp.become('a');
insert into bridges (relationship_id, topic) select id, 'Saturday evening' from ids where key = 'rel';
insert into ids select 'bridge', id from bridges;
insert into bridge_sides (bridge_id, relationship_id, happened) select b.id, b.relationship_id, 'Alice words' from bridges b;
select throws_ok($$ select stopped from bridges $$, '42501', null, 'nobody can read whether safety stopped a bridge');
select throws_ok($$ update bridges set opened_at = now() $$, '42501', null, 'a bridge cannot be opened from the app');
select throws_ok($$ update bridge_sides set sent_at = now() $$, '42501', null, 'or a side handed in without being read first');
select throws_ok($$ update bridge_sides set say = '{}' $$, '42501', null, 'or what Flow says forged');
select pg_temp.become('b');
select is((select count(*) from bridges), 0::bigint, 'the partner does not see a bridge before the first side is safe');
select throws_ok($$ insert into bridge_sides (bridge_id, relationship_id, happened) select b.id, r.id, 'x' from ids b, ids r where b.key = 'bridge' and r.key = 'rel' $$, '42501', null, 'or write for it');
delete from bridges;
reset role;
select is((select count(*) from bridges), 1::bigint, 'or delete it');
update bridges set opened_at = now(); update bridge_sides set sent_at = now();
select pg_temp.become('b');
select is((select topic from bridges), 'Saturday evening', 'then only what it is about');
select is((select count(*) from bridge_sides), 0::bigint, 'and never the words of the other');
insert into bridge_sides (bridge_id, relationship_id, happened) select id, relationship_id, 'Ben words' from bridges;
reset role;
update bridge_sides set sent_at = now(), help = '{control}' where happened = 'Ben words'; update bridges set stopped = true;
select pg_temp.become('a');
select results_eq($$ select happened, help from bridge_sides $$, $$ values ('Alice words', null::text[]) $$, 'a note with support shows only to whom it is for');
select is((select count(*) from submission_status() where activity_id = (select id from ids where key = 'bridge')), 0::bigint, 'nothing tells that the other has written');
update bridge_sides set happened = 'Changed';
select is((select happened from bridge_sides), 'Alice words', 'a side that was handed in is locked');
select hide_bridge_note((select id from ids where key = 'bridge'));
select pg_temp.become('b');
select is((select help from bridge_sides), '{control}'::text[], 'nobody can take away the note of the other');
select hide_bridge_note((select id from ids where key = 'bridge'));
select is((select help from bridge_sides), null, 'but everyone can their own');
select pg_temp.become('c');
select is((select count(*) from bridges) + (select count(*) from bridge_sides), 0::bigint, 'a stranger sees no bridges');
select pg_temp.become('a');
delete from bridges;
select is((select count(*) from bridges), 0::bigint, 'whoever started it can delete it at any time, so that being refused tells nothing');

-- To-dos with tasks inside, and surprises ---------------------------------------------------
select pg_temp.become('a');
insert into ids select 'todo', gen_random_uuid();
insert into tasks (id, relationship_id, title) select (select id from ids where key = 'todo'), id, 'Laundry' from ids where key = 'rel';
insert into task_steps (task_id, relationship_id, title) select t.id, t.relationship_id, 'Whites first' from tasks t where title = 'Laundry';
select lives_ok($$ insert into task_rewards (task_id, relationship_id, words, photo_path) select t.id, t.relationship_id, 'A foot rub', '00000000-0000-0000-0000-00000000000a/s.jpg' from tasks t where title = 'Laundry' $$, 'a surprise can be hidden in a to-do');
reset role;
insert into storage.objects (bucket_id, name) values ('rewards', '00000000-0000-0000-0000-00000000000a/s.jpg');
select pg_temp.become('b');
select is((select count(*) from task_steps), 1::bigint, 'the tasks inside are for both');
select is((select count(*) from task_rewards), 0::bigint, 'but the other one cannot find out that there is a surprise');
select is((select count(*) from storage.objects where bucket_id = 'rewards'), 0::bigint, 'nor its photo');
select lives_ok($$ insert into task_rewards (task_id, relationship_id, words) select t.id, t.relationship_id, 'Breakfast in bed' from tasks t where title = 'Laundry' $$, 'hiding one yourself tells nothing');
select throws_ok($$ insert into task_rewards (task_id, relationship_id, words, won_by) select t.id, t.relationship_id, 'x', '00000000-0000-0000-0000-00000000000b' from tasks t where title = 'Laundry' $$, '42501', null, 'nobody can say that a surprise was earned');
select throws_ok($$ update task_rewards set photo_path = '00000000-0000-0000-0000-00000000000a/s.jpg' $$, 'not_your_file', 'or point at the file of the other one');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('rewards', '00000000-0000-0000-0000-00000000000a/t.jpg') $$, '42501', null, 'or add to their folder');
update tasks set completed_at = now(), completed_by = '00000000-0000-0000-0000-00000000000a' where title = 'Laundry';
select is((select count(*) from task_rewards), 1::bigint, 'whoever did not do it still finds nothing');
select is((select won_by from task_rewards), '00000000-0000-0000-0000-00000000000a', 'and theirs went to the other');
update tasks set completed_by = null where title = 'Laundry';
select is((select count(*) from task_rewards where won_by is not null) + (select count(*) from task_rewards where words = 'A foot rub'), 0::bigint, 'done by both hands out nothing');
update tasks set completed_by = '00000000-0000-0000-0000-00000000000b' where title = 'Laundry';
select results_eq($$ select words from task_rewards where won_by = '00000000-0000-0000-0000-00000000000b' $$, $$ values ('A foot rub') $$, 'whoever did it gets the surprise');
select is((select count(*) from storage.objects where bucket_id = 'rewards'), 1::bigint, 'with its photo');
update task_rewards set words = 'Mine' where words = 'A foot rub';
delete from task_rewards where words = 'A foot rub';
select is((select count(*) from task_rewards where words = 'A foot rub'), 1::bigint, 'which only its maker can change or take away');
select throws_ok($$ insert into task_rewards (task_id, relationship_id, words) select t.id, t.relationship_id, 'Late' from tasks t where title = 'Alice task' and completed_at is not null union all select t.id, t.relationship_id, 'Late' from tasks t where title = 'Laundry' $$, '42501', null, 'nothing can be hidden in a to-do that is done');
update tasks set completed_at = null where title = 'Laundry';
select is((select count(*) from task_rewards where words = 'A foot rub'), 0::bigint, 'and it hides again when the to-do was not done after all');
select pg_temp.become('c');
select is((select count(*) from task_rewards) + (select count(*) from task_steps) + (select count(*) from storage.objects where bucket_id = 'rewards'), 0::bigint, 'a stranger sees none of it');
select pg_temp.become('a');
delete from tasks where title = 'Laundry';
select is((select count(*) from task_steps) + (select count(*) from task_rewards), 0::bigint, 'all of it goes with the to-do');

-- Suggestions -------------------------------------------------------------------------------
insert into suggestions (relationship_id, title, day, starts) select id, 'Date night', current_date, '20:00' from ids where key = 'rel';
insert into ids select 'idea', id from suggestions;
insert into suggestions (relationship_id, title, day, starts, talk) select id, 'A time to talk', current_date, '20:00', true from ids where key = 'rel';
select is((select count(*) from suggestions where talk), 1::bigint, 'someone can ask for a time to talk');
select throws_ok($$ update suggestions set talk = false $$, '42501', null, 'and nobody makes it something else');
delete from suggestions where talk;
select throws_ok($$ insert into suggestions (relationship_id, title, asked_by) select id, 'x', '00000000-0000-0000-0000-00000000000b' from ids where key = 'rel' $$, '42501', null, 'nobody suggests in the name of the other');
select throws_ok($$ select answer_suggestion((select id from ids where key = 'idea'), 'yes') $$, 'not_allowed', 'or says yes for them');
select throws_ok($$ update suggestions set state = 'yes' $$, '42501', null, 'also not directly');
select pg_temp.become('c');
select throws_ok($$ select answer_suggestion((select id from ids where key = 'idea'), 'no') $$, 'not_allowed', 'a stranger cannot answer');
select is((select count(*) from suggestions) + (select count(*) from suggestion_notes), 0::bigint, 'or see any');
select pg_temp.become('b');
select answer_suggestion((select id from ids where key = 'idea'), 'time', 'Working late', current_date + 1, '19:30');
select results_eq($$ select state, day, starts, asked_by from suggestions $$, $$ values ('open', current_date + 1, '19:30'::time, '00000000-0000-0000-0000-00000000000b'::uuid) $$, 'another time is a new question');
select throws_ok($$ select answer_suggestion((select id from ids where key = 'idea'), 'yes') $$, 'not_allowed', 'for the other to answer');
select pg_temp.become('a');
select answer_suggestion((select id from ids where key = 'idea'), 'yes', 'Lovely');
select results_eq($$ select e.title, e.event_date, e.start_time from suggestions s join events e on e.id = s.event_id $$, $$ values ('Date night', current_date + 1, '19:30'::time) $$, 'a yes puts it in the calendar');
select answer_suggestion((select id from ids where key = 'idea'), 'no', 'I am ill');
select is((select count(*) from events where title = 'Date night'), 0::bigint, 'and a no takes it out');
select is((select count(*) from suggestion_notes), 3::bigint, 'what they said stays');
select pg_temp.become('c');
select throws_ok($$ select peel_suggestion((select id from ids where key = 'idea')) $$, 'not_allowed', 'a stranger cannot swipe it away');
select pg_temp.become('a');
select peel_suggestion((select id from ids where key = 'idea'));
select is((select count(*) from suggestions), 1::bigint, 'who answered leaves it for the other');
select pg_temp.become('b');
select peel_suggestion((select id from ids where key = 'idea'));
select is((select count(*) from suggestions) + (select count(*) from suggestion_notes), 0::bigint, 'who read the answer swipes it away for good');
select pg_temp.become('a');
insert into suggestions (relationship_id, title, day) select id, 'A walk', current_date + 1 from ids where key = 'rel';
select pg_temp.become('b');
select throws_ok($$ select peel_suggestion(id) from suggestions $$, 'not_allowed', 'a question is answered first');
select answer_suggestion(id, 'note', 'Is it raining?') from suggestions;
select pg_temp.become('a');
select answer_suggestion(id, 'note', 'Only a little') from suggestions;
select pg_temp.become('b');
select peel_suggestion(id) from suggestions;
select is((select count(*) from suggestions), 0::bigint, 'words are an answer too');
select pg_temp.become('a');
insert into suggestions (relationship_id, title, asks) select id, 'Well done today', false from ids where key = 'rel';
select pg_temp.become('b');
select throws_ok($$ select answer_suggestion((select id from suggestions), 'yes') $$, 'not_allowed', 'a note without a question has no answer');
select peel_suggestion(id) from suggestions;
select is((select count(*) from suggestions), 0::bigint, 'and is gone once read');
select pg_temp.become('a');

-- Newer versions -----------------------------------------------------------------------------
select lives_ok($$ select * from app_releases $$, 'everyone may know about a newer version');
select throws_ok($$ insert into app_releases (app, made_at, link) values ('ios-production', now(), 'https://example.com') $$, '42501', null, 'nobody can point the app somewhere else');

-- What someone is doing, and who they are ------------------------------------------------
select pg_temp.become('a');
insert into tasks (relationship_id, title) select id, 'Ring the bank' from ids where key = 'rel';
insert into activities (relationship_id, kind, item_id, title, day) select i.id, 'task', t.id, t.title, current_date from ids i, tasks t where i.key = 'rel' and t.title = 'Ring the bank';
select lives_ok($$ insert into activities (relationship_id, kind, title, day) select id, 'free', 'Two things', current_date from ids where key = 'rel' $$, 'two things can go on at once');
delete from activities where title = 'Two things';
select throws_ok($$ insert into activities (relationship_id, kind, item_id, title, day) select i.id, 'task', t.id, t.title, current_date from ids i, tasks t where i.key = 'rel' and t.title = 'Ring the bank' $$, '23505', null, 'but the same thing only once');
insert into about_me (photo_path, birthday, hobbies) values ('00000000-0000-0000-0000-00000000000a/face.jpg', '--02-29', 'Pottery');
select throws_ok($$ update about_me set birthday = '1990-13-40' $$, '23514', null, 'a birthday is a day');
select throws_ok($$ update about_me set photo_path = '00000000-0000-0000-0000-00000000000b/face.jpg' $$, 'not_your_file', 'nobody uses a photo of somebody else');
select pg_temp.become('b');
select results_eq($$ select title from activities where ended_at is null $$, $$ values ('Ring the bank') $$, 'the partner sees what someone is busy with');
select results_eq($$ select hobbies from about_me $$, $$ values ('Pottery') $$, 'and reads their profile');
update activities set ended_at = now();
delete from activities;
update about_me set hobbies = 'Nothing';
delete from about_me;
select throws_ok($$ insert into activities (relationship_id, person_id, kind, title, day) select id, '00000000-0000-0000-0000-00000000000a', 'free', 'x', current_date from ids where key = 'rel' $$, '42501', null, 'nobody starts something for the other');
select throws_ok($$ insert into about_me (user_id, job) values ('00000000-0000-0000-0000-00000000000a', 'x') $$, '42501', null, 'or writes their profile');
insert into partner_notes (name, birthday, sizes) values ('Alice', '--05-14', 'Ring M');
select throws_ok($$ insert into partner_notes (user_id, name) values ('00000000-0000-0000-0000-00000000000a', 'x') $$, '42501', null, 'nobody writes notes for the other');
select pg_temp.become('a');
select is((select count(*) from partner_notes), 0::bigint, 'and nobody sees what the partner wrote about them');
select pg_temp.become('b');
select pg_temp.become('a');
select is((select count(*) from activities where ended_at is null) + (select count(*) from about_me where hobbies = 'Pottery'), 2::bigint, 'the partner changes neither');
select pg_temp.become('c');
select is((select count(*) from activities) + (select count(*) from about_me) + (select count(*) from partner_notes), 0::bigint, 'strangers see neither');
select pg_temp.become('b');
update tasks set completed_at = now(), completed_by = '00000000-0000-0000-0000-00000000000b' where title = 'Ring the bank';
select is((select count(*) from activities where ended_at is null), 0::bigint, 'what is ticked off is over, whoever did it');
delete from tasks where title = 'Ring the bank';

-- Games for two, each on their own phone
insert into matches (relationship_id, game, first, second) select id, 'chess', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a' from ids where key = 'rel';
select throws_ok($$ insert into matches (relationship_id, game, first, second) select id, 'chess', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b' from ids where key = 'rel' $$, '23505', null, 'one of each game at a time');
select throws_ok($$ insert into matches (relationship_id, game, first, second) select id, 'four', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c' from ids where key = 'rel' $$, '42501', null, 'nobody plays with a stranger');
select throws_ok($$ update matches set second = '00000000-0000-0000-0000-00000000000c' $$, '42501', null, 'or hands a game to one');
select pg_temp.become('a');
update matches set moves = '{3364}' where count = 0;
update matches set moves = '{1}' where count = 0;
select is((select moves from matches), '{3364}'::integer[], 'the partner sees it and moves, but not from a phone that has missed something');
select pg_temp.become('c');
update matches set winner = 0;
select is((select count(*) from matches), 0::bigint, 'strangers see no games');
select pg_temp.become('a');
select is((select winner from matches), null, 'and change none');
update matches set winner = 1;
update matches set winner = 0;
select is((select winner from matches), 1::smallint, 'what is over stays as it was');
select pg_temp.become('b');

-- The wallet
select pg_temp.become('a');
insert into wallet_cards (kind, title, code, code_type, relationship_id) select 'loyalty', 'Corner shop', '4006381333931', 'ean13', id from ids where key = 'rel';
insert into wallet_cards (kind, title, code) values ('loyalty', 'Bakery', '12');
select throws_ok($$ insert into wallet_cards (kind, title) values ('id', 'Passport') $$, '42501', null, 'documents only go in with the PIN');
select is(save_wallet_card('0000', null, 'id', 'Passport', '2031-05-03', true, '{"number": "Hush-hush 3"}') ->> 'error', 'wrong_pin', 'and with the right one');
select is(save_wallet_card('1234', null, 'id', 'Passport', '2031-05-03', true, '{"number": "Hush-hush 3"}'), '{}', 'then a document is kept');
select is(save_wallet_card('1234', null, 'health', 'Health number', null, false, '{"number": "Hush-hush 4"}'), '{}', 'and a private one');
select throws_ok($$ select sealed from wallet_cards $$, '42501', null, 'the app does not even get the scrambled number');
select throws_ok($$ select save_wallet_card('1234', null, 'loyalty', 'x', null, false, '{}') $$, 'not_allowed', 'loyalty cards have no PIN');
insert into ids select 'card ' || title, id from wallet_cards;
select is(open_wallet_card('1234', (select id from ids where key = 'card Passport')) -> 'inside' ->> 'number', 'Hush-hush 3', 'the PIN opens it');
select is(open_wallet_card('0000', (select id from ids where key = 'card Passport')) ->> 'error', 'wrong_pin', 'a wrong one does not');
delete from wallet_cards where kind <> 'loyalty';
update wallet_cards set title = 'x' where kind <> 'loyalty';
select is((select string_agg(title, ',' order by title) from wallet_cards), 'Bakery,Corner shop,Health number,Passport', 'nothing locked changes without the PIN');
reset role;
select is((select count(*) from wallet_cards where encode(sealed, 'escape') like '%Hush%'), 0::bigint, 'what is stored cannot be read');
select pg_temp.become('b');
select is((select string_agg(title, ',' order by title) from wallet_cards), 'Corner shop,Passport', 'the partner sees only what is shared');
select is(open_wallet_card('5678', (select id from ids where key = 'card Passport')) -> 'inside' ->> 'number', 'Hush-hush 3', 'and opens it with their own PIN');
select throws_ok($$ select open_wallet_card('5678', (select id from ids where key = 'card Health number')) $$, 'not_allowed', 'never a private one');
select throws_ok($$ select save_wallet_card('5678', (select id from ids where key = 'card Passport'), 'id', 'x', null, false, '{}') $$, 'not_allowed', 'nor changes a shared one');
select delete_wallet_card('5678', (select id from ids where key = 'card Passport'));
delete from wallet_cards;
update wallet_cards set title = 'x';
select throws_ok($$ insert into wallet_cards (kind, title, code, user_id) values ('loyalty', 'x', '1', '00000000-0000-0000-0000-00000000000a') $$, '42501', null, 'nor adds one for the other');
select is((select string_agg(title, ',' order by title) from wallet_cards), 'Corner shop,Passport', 'nor deletes any');
select pg_temp.become('c');
select is((select count(*) from wallet_cards), 0::bigint, 'strangers see no cards');
select throws_ok($$ insert into wallet_cards (kind, title, code, relationship_id) select 'loyalty', 'x', '1', id from ids where key = 'rel' $$, '42501', null, 'and put none with somebody else');

select pg_temp.become('b');
select leave_relationship();
select is((select count(*) from wallet_cards) + (select count(*) from partner_notes), 0::bigint, 'leaving ends access to shared cards, and the notes about the partner go');
select is((select count(*) from tasks) + (select count(*) from interpretations) + (select count(*) from check_ins) + (select count(*) from quick_notes)
  + (select count(*) from money_items) + (select count(*) from businesses) + (select count(*) from energy_tags), 0::bigint, 'leaving ends access to shared data');
select is(open_locked_notes('5678') -> 'notes', '[]', 'and to shared locked notes');
select ok(not is_our_channel((select 'couple:' || id from ids where key = 'rel')), 'and to the sign that something changed');
select is((select count(*) from communication_profiles), 0::bigint, 'and to the former partner''s profile');
select pg_temp.become('a');
select is((select count(*) from profiles), 1::bigint, 'the former partner''s profile is no longer readable');
select pg_temp.become('b');
select is((select count(*) from about_me) + (select count(*) from activities) + (select count(*) from matches), 0::bigint, 'nor who they are or what they are doing');
select pg_temp.become('a');
update ids set code = (select code from create_invitation()) where key = 'rel';
select pg_temp.become('c');
select throws_ok($$ select accept_invitation((select code from ids where key = 'rel')) $$, 'relationship_closed', 'a new partner cannot join an old shared history');
select pg_temp.become('b');
select lives_ok($$ select accept_invitation((select code from ids where key = 'rel')) $$, 'the same partner can return');

-- Deleting an account ---------------------------------------------------------------------
select pg_temp.become('a');
select delete_my_account();
reset role;
select is((select count(*) from auth.users where email = 'alice@example.com'), 0::bigint, 'account is deleted');
select is((select count(*) from journal_entries) + (select count(*) from flow_memory) + (select count(*) from flow_talks) + (select count(*) from about_me) + (select count(*) from activities), 0::bigint, 'with its private content');
select is((select count(*) from tasks), 2::bigint, 'shared household data stays for the partner');
select results_eq($$ select body from quick_notes $$, $$ values ('Alice shared note') $$, 'shared quick notes stay, private ones are gone');
select results_eq($$ select id from locked_notes $$, $$ select id from ids where key = 'wifi' $$, 'so with locked ones');

-- What calls cost: for nobody who uses the app, and without a word on whose they were
select is((select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns where table_name = 'ai_costs'),
  'id,day,feature,model,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens,searches', 'costs say nothing about a person');
insert into ai_costs (feature, model, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, searches) values
  ('flow', 'claude-opus-5-6', 1000, 500, 10000, 2000, 0), ('flow', 'claude-opus-5-6', 0, 0, 0, 0, 2);
select results_eq($$ select calls, dollars from ai_cost_report where feature = 'flow' $$, $$ values (2::bigint, 0.0460) $$, 'the report adds them up');
select pg_temp.become('b');
select throws_ok($$ select * from ai_costs $$, '42501', null, 'costs are not for users');
select throws_ok($$ select * from ai_cost_report $$, '42501', null, 'nor is the report');
reset role;

-- Alone, and with a housemate ---------------------------------------------------------------
-- Dina and Eli have been using it alone. Then they share a flat.
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000d', 'dina@example.com', '{"display_name":"Dina"}'),
  ('00000000-0000-0000-0000-00000000000e', 'eli@example.com', '{"display_name":"Eli"}');
select pg_temp.become('d');
insert into ids select 'dina', open_space('solo');
select is(open_space('solo'), (select id from ids where key = 'dina'), 'opening it twice is the same space');
insert into tasks (relationship_id, title, assigned_to) select id, 'Dina task', '00000000-0000-0000-0000-00000000000d' from ids where key = 'dina';
insert into money_items (relationship_id, direction, title, amount, category, repeats, starts_on) select id, 'in', 'Dina pay', 1000, 'salary', 'monthly', '2026-01-01' from ids where key = 'dina';
insert into businesses (owner_id, name) values ('00000000-0000-0000-0000-00000000000d', 'Dina shop');
insert into about_me (user_id, hobbies) values ('00000000-0000-0000-0000-00000000000d', 'Climbing');
insert into energy_tags (user_id, kind, until) values ('00000000-0000-0000-0000-00000000000d', 'low', current_date);
insert into ids select 'flat', open_space('housemates');
update ids set code = (select code from create_invitation()) where key = 'flat';
select is((select kind || own from relationships r join relationship_members m on m.relationship_id = r.id where r.id = (select id from ids where key = 'dina')), 'solotrue', 'her own space stays next to the shared one');
insert into tasks (relationship_id, title) select id, 'Take the bins out' from ids where key = 'flat';

select pg_temp.become('e');
insert into ids select 'eli', open_space('couple');
insert into money_items (relationship_id, direction, title, amount, category, repeats, starts_on) select id, 'out', 'Eli gym', 30, 'subscription', 'monthly', '2026-01-01' from ids where key = 'eli';
select throws_ok($$ select accept_invitation((select code from ids where key = 'flat')) $$, 'code_for_friends', 'a code of a friend doesn''t make you partners');
select throws_ok($$ select open_space('friends') $$, 'not_allowed', 'there are three kinds');
select is(join_space((select code from ids where key = 'flat'), 'housemates'), (select id from ids where key = 'flat'), 'Eli moves in');
select results_eq($$ select title from tasks $$, $$ values ('Take the bins out') $$, 'housemates see the household');
select results_eq($$ select title from money_items $$, $$ values ('Eli gym') $$, 'but only their own money');
select is((select count(*) from businesses) + (select count(*) from about_me) + (select count(*) from energy_tags), 0::bigint, 'and nothing of each other''s business, profile or energy');
select is((select count(*) from profiles), 2::bigint, 'they do see each other''s name');
select is((select count(*) from relationships), 2::bigint, 'each has the shared space and their own');
select throws_ok($$ insert into tasks (relationship_id, title) select id, 'x' from ids where key = 'dina' $$, '42501', null, 'nobody writes in the other''s own space');
select throws_ok($$ update relationship_members set own = true $$, '42501', null, 'or says which space is whose');
select throws_ok($$ update relationships set kind = 'couple' $$, '42501', null, 'or what kind it is');
select throws_ok($$ select open_space('couple') $$, 'already_connected', 'or changes it while the other is there');
select throws_ok($$ select move_space((select id from ids where key = 'flat'), (select id from ids where key = 'eli'), '00000000-0000-0000-0000-00000000000e') $$, '42501', null, 'or moves it');
insert into split_bills (relationship_id, title, amount, starts_on, paid_by) select id, 'Rent', 900, current_date, '00000000-0000-0000-0000-00000000000d' from ids where key = 'flat';
select throws_ok($$ insert into split_bills (relationship_id, title, amount, starts_on, paid_by) select id, 'x', 9, current_date, '00000000-0000-0000-0000-00000000000a' from ids where key = 'flat' $$, '23503', null, 'only the two of them pay');
insert into businesses (relationship_id, name) select id, 'Candle corner' from ids where key = 'flat';
insert into task_steps (task_id, relationship_id, title) select t.id, i.id, 'Find the bags' from tasks t, ids i where t.title = 'Take the bins out' and i.key = 'eli';
select is((select relationship_id from task_steps), (select id from ids where key = 'flat'), 'a step is where its to-do is');
insert into split_dues (bill_id, relationship_id, due_on, settled_at) select id, relationship_id, starts_on, now() from split_bills;
select pg_temp.become('d');
select is((select count(*) from split_dues), 1::bigint, 'both see what is split and paid back');
select results_eq($$ select name from businesses order by name $$, $$ values ('Candle corner'), ('Dina shop') $$, 'a business is shared only when someone chooses that');
select results_eq($$ select title from tasks order by title $$, $$ values ('Dina task'), ('Take the bins out') $$, 'what Dina had before is still there for her');
select pg_temp.become('c');
select is((select count(*) from split_bills) + (select count(*) from split_dues), 0::bigint, 'strangers see none of it');
select pg_temp.become('e');
select leave_relationship();
select results_eq($$ select title from money_items $$, $$ values ('Eli gym') $$, 'who moves out keeps their own things');
select is((select count(*) from tasks) + (select count(*) from split_bills), 0::bigint, 'and no longer sees the household');
select pg_temp.become('d');
select throws_ok($$ select open_space('couple') $$, 'space_closed', 'what the housemate left behind doesn''t go into something new');
select leave_relationship();
select is(open_space('couple'), (select id from ids where key = 'dina'), 'after leaving it, Dina can start with a partner');
select is((select assigned_to from tasks), '00000000-0000-0000-0000-00000000000d'::uuid, 'and still has everything as it was');
update ids set code = (select code from create_invitation()) where key = 'dina';
select pg_temp.become('e');
select throws_ok($$ select join_space((select code from ids where key = 'dina'), 'housemates') $$, 'code_for_partners', 'the other way round neither');
select accept_invitation((select code from ids where key = 'dina'));
select is((select count(*) from money_items), 2::bigint, 'as partners they share what each had');
select is((select count(*) from about_me) + (select count(*) from businesses), 2::bigint, 'and see each other''s profile and business');
select delete_my_account();
select pg_temp.become('d');
select open_space('solo');
select is((select count(*) from relationships where kind = 'solo' and closed), 1::bigint, 'who is left can go on alone with what is there');
select delete_my_account();
reset role;
select is((select count(*) from relationships where id in (select id from ids where key in ('dina', 'eli', 'flat'))), 0::bigint, 'and nothing is left when both are gone');

-- Usage limit
select ok(claim_ai_request('00000000-0000-0000-0000-00000000000b', 'x', 1), 'first request is allowed');
select ok(not claim_ai_request('00000000-0000-0000-0000-00000000000b', 'x', 1), 'then the limit applies');

select is((select count(*) from pg_tables t where schemaname = 'public' and not rowsecurity), 0::bigint, 'every table has row level security');
select * from finish();
rollback;
