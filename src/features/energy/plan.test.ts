import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlanItem } from '../../lib/types.ts';
import type { Waiting } from '../dashboard/piles.ts';
import { activeTag, effortOf, isDone, pickOne, total } from './plan.ts';

const item = (title: string, effort: number, extra: Partial<PlanItem> = {}): PlanItem => ({ id: title, day: '2026-05-05', title, effort, done_at: null, task: null, todo: null, ...extra });
const waiting = (title: string): Waiting => ({ id: title, area: 'business', title, due: null, late: false });

test('effort adds up, and is remembered from last time', () => {
  const items = [item('Invoice', 3), item('Shower', 1), item('invoice', 1)];
  assert.equal(total(items), 5);
  assert.equal(effortOf('INVOICE', items), 3);
  assert.equal(effortOf('New thing', items), 2);
});

test('something is done when it is ticked here or on its own list', () => {
  assert.equal(isDone(item('a', 1)), false);
  assert.equal(isDone(item('a', 1, { done_at: 'x' })), true);
  assert.equal(isDone(item('a', 1, { todo: { id: 't', completed_at: 'x' } })), true);
});

test('picks the first thing that still fits', () => {
  const before = [item('Big', 3), item('Small', 1)];
  const list = [waiting('Big'), waiting('Small')];
  assert.equal(pickOne(list, before, 3)?.title, 'Big');
  assert.equal(pickOne(list, before, 2)?.title, 'Small');
  assert.equal(pickOne(list, before, 0), null);
});

test('a tag shows up to and including its last day', () => {
  const tags = [{ user_id: 'a', kind: 'flare' as const, message: '', until: '2026-05-05' }];
  assert.ok(activeTag(tags, 'a', '2026-05-05'));
  assert.equal(activeTag(tags, 'a', '2026-05-06'), undefined);
  assert.equal(activeTag(tags, 'b', '2026-05-05'), undefined);
});
