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
select throws_ok($$ select accept_invitation('WRONGCODE') $$, 'invalid_invitation', 'unknown codes are refused');
select lives_ok($$ select accept_invitation(lower((select code from ids where key = 'rel'))) $$, 'partner can accept');
select is((select count(*) from relationship_members), 2::bigint, 'both are members');
select is((select relationship_id from shopping_items), (select id from ids where key = 'rel'), 'solo space moves into the shared one');
select is((select relationship_id from quick_notes), (select id from ids where key = 'rel'), 'so do shared quick notes');
delete from quick_notes;
select is((select count(*) from tasks), 1::bigint, 'partner sees shared tasks');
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
reset role;
insert into ai_insights (user_id, prompt, result) values ('00000000-0000-0000-0000-00000000000a', 'p', '{}');
insert into interpretations (author_id, relationship_id, direction, message, result)
  select '00000000-0000-0000-0000-00000000000a', id, 'outgoing', 'draft', '{}' from ids where key = 'rel';
select pg_temp.become('b');
select is((select count(*) from journal_entries), 0::bigint, 'partner cannot read the journal');
select is((select count(*) from reflections), 0::bigint, 'partner cannot read reflections');
select is((select count(*) from ai_insights), 0::bigint, 'partner cannot read insights');
select throws_ok($$ insert into journal_entries (user_id, body) values ('00000000-0000-0000-0000-00000000000a', 'x') $$, '42501', null, 'partner cannot write into the journal');
select is((select count(*) from interpretations), 0::bigint, 'interpretations are private at first');
select pg_temp.become('a');
select throws_ok($$ update interpretations set result = '{"meaning":"forged"}' $$, '42501', null, 'AI output cannot be edited');
update interpretations set shared = true;
select pg_temp.become('b');
select is((select count(*) from interpretations), 1::bigint, 'shared interpretations reach the partner');
select pg_temp.become('a');
select is((select count(*) from journal_entries), 1::bigint, 'the owner still has their journal');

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

-- Leaving ---------------------------------------------------------------------------
select pg_temp.become('b');
select leave_relationship();
select is((select count(*) from tasks) + (select count(*) from interpretations) + (select count(*) from check_ins) + (select count(*) from quick_notes), 0::bigint, 'leaving ends access to shared data');
select is((select count(*) from communication_profiles), 0::bigint, 'and to the former partner''s profile');
select pg_temp.become('a');
select is((select count(*) from profiles), 1::bigint, 'the former partner''s profile is no longer readable');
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
select is((select count(*) from journal_entries), 0::bigint, 'with its private content');
select is((select count(*) from tasks), 1::bigint, 'shared household data stays for the partner');
select results_eq($$ select body from quick_notes $$, $$ values ('Alice shared note') $$, 'shared quick notes stay, private ones are gone');

-- Usage limit
select ok(claim_ai_request('00000000-0000-0000-0000-00000000000b', 'x', 1), 'first request is allowed');
select ok(not claim_ai_request('00000000-0000-0000-0000-00000000000b', 'x', 1), 'then the limit applies');

select is((select count(*) from pg_tables t where schemaname = 'public' and not rowsecurity), 0::bigint, 'every table has row level security');
select * from finish();
rollback;
