import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkInStatus, nudgesOf, stageOf } from './status.ts';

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

test('whoever still has to answer hears about it, and then the other one that it is open', () => {
  const nudge = (subs: ReturnType<typeof by>[], me: string, now = '2026-05-02') => nudgesOf([checkIn], subs, [], me, 'Sam', now)[0];
  assert.equal(nudge([], 'me'), undefined);
  assert.equal(nudge([], 'ben')?.title, 'Sam started a check-in');
  assert.equal(nudge([by('me')], 'ben')?.title, 'Sam did your check-in');
  assert.equal(nudge([by('me')], 'me'), undefined);
  const both = [by('me'), { ...by('ben'), submitted_at: '2026-05-02T09:00:00Z' }];
  assert.equal(nudge(both, 'me')?.from, 'read');
  assert.equal(nudge(both, 'ben'), undefined);
  assert.equal(nudge(both, 'me', '2026-05-20'), undefined);
});

test('a bridge someone opened waits for the other side', () => {
  const bridge = { id: 'b', created_by: 'ben', opened_at: '2026-05-01', finished_at: null, result: null, bridge_sides: [] };
  assert.equal(nudgesOf([], [], [bridge], 'me', 'Ben')[0]?.path, '/us/bridges/b');
  assert.deepEqual(nudgesOf([], [], [{ ...bridge, opened_at: null }], 'me', 'Ben'), []);
  assert.deepEqual(nudgesOf([], [], [bridge], 'ben', 'Me'), []);
  const done = { ...bridge, finished_at: '2026-05-03T10:00:00Z', result: {} as never };
  assert.equal(nudgesOf([], [], [done], 'ben', 'Me', '2026-05-04')[0]?.from, 'read');
  assert.deepEqual(nudgesOf([], [], [done], 'me', 'Ben', '2026-05-04'), []);
});
