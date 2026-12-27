import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overdue, titleFor, tooLate, uuid } from './talk.ts';

test('a talk is called after how it began', () => {
  assert.equal(titleFor('  What do\nothers charge? '), 'What do others charge?');
  assert.equal(titleFor(''), 'Thinking it through');
  assert.equal(titleFor('word '.repeat(60)).length <= 80, true);
});
test('waits for an answer as long as the server may take', () => {
  assert.equal(overdue('2026-01-01T10:00:00Z', new Date('2026-01-01T10:02:30Z')), false);
  assert.equal(overdue('2026-01-01T10:00:00Z', new Date('2026-01-01T10:03:00Z')), true);
});
test('undo is for the same day', () => {
  assert.equal(tooLate('2026-01-01T10:00:00Z', new Date('2026-01-02T09:00:00Z')), false);
  assert.equal(tooLate('2026-01-01T10:00:00Z', new Date('2026-01-02T11:00:00Z')), true);
  assert.equal(tooLate(undefined), false);
});
test('names look like names', () => assert.match(uuid(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/));
