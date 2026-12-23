import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Goal, HouseholdNote, Task } from '../../lib/types.ts';
import { collectPlans, countPlans } from './plans.ts';

const now = '2026-05-10';
const noon = (day: string) => `${day}T12:00:00`;
const task = (id: string, due_on: string | null, done?: string): Task =>
  ({ id, title: id, description: '', assigned_to: null, due_on, completed_at: done ? noon(done) : null });
const reminder = (id: string, remind_on: string, done?: string): HouseholdNote =>
  ({ id, kind: 'reminder', title: id, body: '', remind_on, done_at: done ? noon(done) : null });
const goal = (status: Goal['status'], steps: [string, string?][]): Goal => ({
  id: 'g', kind: 'goal', category: 'other', title: 'g', description: '', target_on: null, status, goal_reviews: [],
  goal_commitments: steps.map(([id, done]) => ({ id, body: id, assigned_to: null, done_at: done ? noon(done) : null })),
});
const ids = (plans: ReturnType<typeof collectPlans>) => plans.map((p) => `${p.id}:${p.status}`);

test('sorts by urgency, then deadline', () => {
  const tasks = [task('someday', null), task('later', '2026-05-12'), task('late', '2026-05-09'), task('now', now), task('older', '2026-05-01')];
  assert.deepEqual(ids(collectPlans(tasks, [], [], now)), ['older:overdue', 'late:overdue', 'now:today', 'later:todo', 'someday:todo']);
});

test('finished plans count for seven days', () => {
  const tasks = [task('a', null, '2026-05-10'), task('b', null, '2026-05-04'), task('c', null, '2026-05-03')];
  assert.deepEqual(ids(collectPlans(tasks, [], [], now)), ['a:done', 'b:done']);
});

test('reminders count from a week ahead, and notes never do', () => {
  const notes = [reminder('soon', '2026-05-17'), reminder('far', '2026-05-18'), { ...reminder('note', now), kind: 'note' as const }];
  assert.deepEqual(ids(collectPlans([], notes, [], now)), ['soon:todo']);
});

test('open commitments count only while their goal is active', () => {
  assert.deepEqual(ids(collectPlans([], [], [goal('active', [['x'], ['y', now]])], now)), ['x:todo', 'y:done']);
  assert.deepEqual(ids(collectPlans([], [], [goal('completed', [['x'], ['y', now]])], now)), ['y:done']);
});

test('counts every status', () => {
  const plans = collectPlans([task('a', now), task('b', null), task('c', null, now)], [reminder('d', '2026-05-01')], [], now);
  assert.deepEqual(countPlans(plans), { done: 1, todo: 1, today: 1, overdue: 1 });
});
