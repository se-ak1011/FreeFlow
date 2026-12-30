import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Suggestion } from '../../lib/types.ts';
import { arrangedText, askText, inWords, lastDraft, noWords, sharp, stepOf, talkTitle, talkWhen } from './talk.ts';

test('asking says what someone needs, and calms', () => {
  assert.equal(askText('heard', ['okay'], 'the weekend.'), 'We’re okay. I’d like you to just listen, there’s nothing to fix. It’s about: the weekend.');
  assert.equal(askText(null, [], ' '), '');
});
test('the words start with yourself', () => {
  assert.equal(inWords({ what: 'The dishes are left for me.', feel: 'Tired and alone', help: 'Doing them together' }), 'When the dishes are left for me, I feel tired and alone. What would help me is doing them together.');
  assert.equal(inWords({ ...noWords, what: 'I come home late' }), 'I want to talk about when I come home late.');
  assert.equal(inWords(noWords), '');
  assert.equal(sharp({ ...noWords, what: 'You NEVER listen' }), 'never');
  assert.equal(sharp({ ...noWords, what: 'I wasn’t heard' }), undefined);
});
test('both get the same turns', () => {
  assert.deepEqual(([0, 1, 2, 3] as const).map((s) => stepOf(s, 'Sam', 'Ben').title), ['Sam talks', 'Ben says it back', 'Ben talks', 'Sam says it back']);
});
const draft = { point: 'p', words: 'w', back: 'b', about: 'a', need: 'heard' as const };
test('the last draft stays, also when Flow only asks something after it', () => {
  const said = { reply: 'r', question: null, answers: [], draft, safety: null };
  assert.equal(lastDraft([{ from: 'me', text: 'x' }, { from: 'flow', said }, { from: 'me', text: 'y' }, { from: 'flow', said: { ...said, draft: null } }]), draft);
  assert.equal(lastDraft([{ from: 'me', text: 'x' }]), null);
});
test('Flow hears who asked for the talk', () => {
  const s = { id: '1', title: talkTitle, note: 'It’s about: the weekend.', day: null, starts: null, state: 'open', asks: true, talk: true, gone_for: [], created_by: 'ben', asked_by: 'ben', changed_by: 'ben', changed_at: '', created_at: '', event_id: null, suggestion_notes: [] } as Suggestion;
  assert.equal(arrangedText([s], 'sam', 'Ben'), 'Ben asked for it. When: not chosen yet. What was written with it: It’s about: the weekend.');
  assert.equal(arrangedText([{ ...s, talk: false }], 'sam', 'Ben'), null);
  assert.equal(talkWhen(s), 'When you’re ready');
});
