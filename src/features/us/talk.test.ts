import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askText, inWords, noWords, sharp, stepOf } from './talk.ts';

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
