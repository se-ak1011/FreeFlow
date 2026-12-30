import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Suggestion } from '../../lib/types.ts';
import { hanging, ideaStage, ideaStatus, lastWord, saidText, settled, whenText } from './ideas.ts';

const now = '2026-05-10';
const idea = (more: Partial<Suggestion> = {}): Suggestion => ({
  id: 's', title: 'Date night', note: '', day: now, starts: '20:00:00', state: 'open', created_by: 'ben', asked_by: 'ben', changed_by: 'ben', changed_at: '2026-05-10T10:00:00Z', created_at: '2026-05-10T10:00:00Z', event_id: null, asks: true, talk: false, gone_for: [], suggestion_notes: [], ...more,
});

test('says when in words', () => {
  assert.deepEqual([whenText(now, '20:00:00', now), whenText(now, '09:00', now), whenText('2026-05-11', null, now), whenText(null, null, now)], ['Tonight, 20:00', 'Today, 09:00', 'Tomorrow', 'Any time']);
});

test('one asks and the other answers', () => {
  assert.equal(ideaStage(idea(), 'me', now), 'answer');
  assert.equal(ideaStage(idea(), 'ben', now), 'waiting');
  // Another time turns it around.
  assert.equal(ideaStage(idea({ asked_by: 'me' }), 'me', now), 'waiting');
  assert.equal(ideaStage(idea({ state: 'yes' }), 'me', now), 'yes');
  assert.equal(ideaStage(idea({ day: '2026-05-09' }), 'me', now), 'over');
  assert.equal(ideaStage(idea({ day: null, starts: null }), 'me', '2027-01-01'), 'answer');
  assert.equal(ideaStatus(idea(), 'me', 'Ben', now), 'Ben asks: tonight, 20:00?');
  assert.equal(ideaStatus(idea({ state: 'yes', day: '2026-05-15' }), 'me', 'Ben', now), 'Yes, Fri 15 May, 20:00');
});

test('keeps what was said short', () => {
  const said = { id: 'n', author_id: 'ben', said: 'time' as const, body: 'Working late', day: '2026-05-11', starts: '19:30:00', created_at: '' };
  assert.equal(saidText(said, 'Ben', now), 'Ben: rather tomorrow, 19:30. Working late');
  assert.equal(saidText({ ...said, said: 'yes', body: '' }, 'You', now), 'You said yes');
  assert.equal(saidText({ ...said, said: 'note', body: 'I’ll cook' }, 'Ben', now), 'Ben: I’ll cook');
  const ben = { id: 'ben', name: 'Ben' };
  assert.equal(lastWord(idea({ suggestion_notes: [said] }), ben, now), 'Ben: rather tomorrow, 19:30. Working late');
  assert.equal(lastWord(idea(), ben, now), 'Ben suggests this: tonight, 20:00');
});

test('what hangs on Home', () => {
  const on = (s: Partial<Suggestion>, who = 'me') => hanging([idea(s)], who, now).length === 1;
  assert.ok(on({}));
  assert.ok(!on({}, 'ben'), 'not what you ask yourself');
  assert.ok(on({ day: '2026-05-01' }), 'also when nobody came to it');
  // An answer hangs on the other side, until it is swiped away.
  const yes = { state: 'yes' as const, changed_by: 'me', gone_for: ['me'] };
  assert.deepEqual([on(yes), on(yes, 'ben'), on({ ...yes, gone_for: ['me', 'ben'] }, 'ben')], [false, true, false]);
  assert.ok(on({ asked_by: 'me', changed_by: 'me', gone_for: ['me'] }, 'ben'), 'another time');
  assert.ok(on({ changed_by: 'me', gone_for: ['me'] }, 'ben'), 'a word without an answer');
  assert.ok(on({ asks: false }) && !on({ asks: false }, 'ben'));
  assert.deepEqual(hanging([idea({ id: 'n', asks: false }), idea({ id: 'q', changed_at: '2026-05-09T10:00:00Z' })], 'me', now).map((s) => s.id), ['q', 'n']);
});

test('words are an answer too', () => {
  const word = (author_id: string, said: 'note' | 'time' = 'note') => ({ id: author_id, author_id, said, body: 'Rather fish', day: null, starts: null, created_at: '' });
  const can = (...suggestion_notes: Suggestion['suggestion_notes']) => settled(idea({ suggestion_notes }), 'me', now);
  assert.deepEqual([can(), can(word('ben')), can(word('me'), word('ben')), can(word('me'), word('ben', 'time'))], [false, false, true, false]);
  assert.ok(settled(idea({ state: 'yes' }), 'me', now));
});
