import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkInStatus, stageOf } from './status.ts';

const checkIn = { id: 'c1', created_by: 'me', created_at: '2026-05-01T12:00:00Z' };
const by = (user_id: string) => ({ activity_id: 'c1', user_id, submitted_at: '2026-05-01T13:00:00Z' });
const status = (subs: ReturnType<typeof by>[], now: string) => checkInStatus([checkIn], subs, 'me', 'Ben', 7, now);

test('answers open to both only when both have submitted', () => {
  assert.equal(stageOf('c1', [], 'me'), 'answer');
  assert.equal(stageOf('c1', [by('ben')], 'me'), 'answer');
  assert.equal(stageOf('c1', [by('me')], 'me'), 'waiting');
  assert.equal(stageOf('c1', [by('me'), by('ben')], 'me'), 'together');
  assert.equal(stageOf('other', [by('me'), by('ben')], 'me'), 'answer');
});

test('a new check-in is due once the chosen rhythm has passed', () => {
  const both = [by('me'), by('ben')];
  assert.equal(status(both, '2026-05-07').due, false);
  assert.equal(status(both, '2026-05-08').due, true);
  assert.equal(checkInStatus([], [], 'me', 'Ben', 7).due, true);
});

test('an unfinished check-in is continued rather than replaced', () => {
  assert.equal(status([], '2026-06-30').due, false);
  assert.equal(status([by('me')], '2026-06-30').due, false);
});
