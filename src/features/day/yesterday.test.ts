import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RoutineItem } from '../../lib/types.ts';
import { isOn, roomFrom } from './plan.ts';
import { comesBack, nth, oftenLabel, oftenOf } from './routine.ts';
import { leftOf } from './yesterday.ts';

const every = [1, 2, 3, 4, 5, 6, 7];
const item = (id: string, starts: string, more: Partial<RoutineItem> = {}): RoutineItem => ({ id, title: id, picture: null, starts: `${starts}:00`, minutes: 30, days: every, for_kids: false, child_id: null, ...more });
const day = '2026-12-30'; // a Wednesday
const mark = (item_id: string, state: 'done' | 'skipped' | null, at: string | null = null) => ({ day, item_id, at, state });

test('someone who fell asleep before ticking off bedtime can still do it', () => {
  const items = [item('Dinner', '18:00'), item('Bedtime', '21:00'), item('Bath', '19:00', { days: [6] }), item('Theirs', '20:00', { private_to: 'b' }), item('Water', '09:00', { any_time: true })];
  const left = (marks: ReturnType<typeof mark>[], used = false) => leftOf(day, items, marks, [{ id: 'Bins', title: 'Bins', assigned_to: null }], 'a', used).map((l) => l.id);
  assert.deepEqual(left([mark('Dinner', 'done')]), ['Bedtime']);
  assert.deepEqual(left([mark('Dinner', 'done'), mark('Bedtime', 'skipped')]), []);
  assert.deepEqual(left([mark('Dinner', 'done'), mark('Bins', null, '17:00')]), ['Bins', 'Bedtime']);
  // Nobody hears about a day without the app.
  assert.deepEqual(left([]), []);
  assert.deepEqual(left([], true), ['Dinner', 'Bedtime']);
});

test('things come back every day, week or month', () => {
  assert.deepEqual(comesBack('week', day), { days: [3], month_day: null });
  const last = { ...comesBack('month', '2026-12-31') };
  assert.deepEqual([isOn(last, '2027-01-31'), isOn(last, '2027-02-28'), isOn(last, '2027-01-30'), isOn(last, '2027-04-30')], [true, true, false, true]);
  assert.deepEqual([oftenOf(last), oftenOf({ days: every }), oftenOf({ days: [1, 4] })], ['month', 'day', 'week']);
  assert.equal(oftenLabel(last), 'every month on the 31st');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(nth), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd']);
});

test('the next time there is room', () => {
  assert.equal(roomFrom(600, 30, []), 600);
  assert.equal(roomFrom(600, 30, [{ from: 610, to: 660 }]), 660);
});
