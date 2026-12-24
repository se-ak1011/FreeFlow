import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeTag, isLow, leftToday, pick } from './plan.ts';

const day = (level: number | null, budget: number | null = null) => ({ day: '2026-01-10', level, budget, symptoms: [], quiet: true });

test('the less energy, the fewer things are enough', () => {
  assert.deepEqual([1, 2, 3, 4].map((l) => leftToday(day(l))), [0, 1, 2, 3]);
  assert.equal(leftToday(day(3, 1)), 1);
  // An earlier version kept points here, which were more.
  assert.equal(leftToday(day(2, 4)), 1);
  assert.ok(isLow(day(2)) && !isLow(day(3)) && !isLow(day(null)) && !isLow());
});

test('picks the most urgent, and other ones when asked', () => {
  assert.deepEqual(pick(['a', 'b', 'c'], 2, 0), ['a', 'b']);
  assert.deepEqual(pick(['a', 'b', 'c'], 2, 2), ['c', 'a']);
  assert.deepEqual(pick(['a'], 3, 5), ['a']);
  assert.deepEqual(pick([], 3, 0), []);
});

test('a tag counts up to and including its last day', () => {
  const tags = [{ user_id: 'ben', kind: 'flare' as const, message: '', until: '2026-01-10' }];
  assert.ok(activeTag(tags, 'ben', '2026-01-10'));
  assert.equal(activeTag(tags, 'ben', '2026-01-11'), undefined);
  assert.equal(activeTag(tags, 'alice', '2026-01-10'), undefined);
});
