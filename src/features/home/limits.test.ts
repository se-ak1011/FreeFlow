import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays } from '../../lib/dates.ts';
import type { Urgency } from '../../theme.ts';
import { daysToMove, dayText, forecast, nearing, onDayOnly, urgencyNow, waits } from './limits.ts';

const day = '2026-05-04';
const task = { title: 'Laundry', ...onDayOnly(day), start_urgency: 'green' as Urgency };
const colors = (days: number, start: Urgency = 'green', title = 'Tax return') => Array.from({ length: days + 2 }, (_, i) =>
  urgencyNow({ title, due_on: addDays(day, days), limit_from: day, start_urgency: start }, addDays(day, i))[0]).join('');

test('a to-do keeps the colour someone chose, also on its day and after it', () => {
  assert.equal(colors(3, 'green', 'Laundry'), 'ggggg');
  assert.equal(colors(3, 'orange', 'Laundry'), 'ooooo');
  assert.equal(urgencyNow({ ...task, due_on: null, start_urgency: 'red' }, '2030-01-01'), 'red');
  assert.equal(forecast(task, day), 'The colour only changes if you change it.');
});
test('a deadline turns by itself as it comes closer, and only upwards', () => {
  assert.equal(colors(10), 'gggggoooorrr');
  assert.equal(colors(3, 'red'), 'rrrrr');
  assert.equal(urgencyNow({ ...task, serious: true }, day), 'red');
  assert.equal(urgencyNow({ ...task, title: 'Tax return', serious: false }, day), 'green');
  assert.equal(forecast({ title: 'Tax return', due_on: addDays(day, 7), limit_from: day, start_urgency: 'green' }, day), 'Turns orange Wed 6 May, then red Sun 10 May.');
});
test('what belongs before an appointment has a limit too, and a time today comes closer', () => {
  const pack = { ...task, title: 'Pack', due_on: addDays(day, 5), event_id: 'e' };
  assert.deepEqual([urgencyNow({ ...pack, due_on: addDays(day, 9) }, day), urgencyNow(pack, day), urgencyNow(pack, addDays(day, 4))], ['green', 'orange', 'red']);
  assert.deepEqual([300, 120, 30, 0, -1].map(nearing), ['green', 'orange', 'red', 'red', undefined]);
});
test('what is for a later day waits for it', () => {
  const friday = onDayOnly(addDays(day, 4));
  assert.deepEqual([0, 3, 4, 5].map((i) => waits(friday, addDays(day, i))), [true, true, false, false]);
  assert.equal(waits({ limit_from: null }, day), false);
});
test('only a deadline is ever overdue', () => {
  const says = (more: object, now = day) => dayText({ ...task, ...more }, now);
  assert.deepEqual([says({}), says({ due_on: null }), says({}, addDays(day, 1)), says({}, addDays(day, 3)), says({ due_on: addDays(day, 3) })], ['Today', 'Whenever', 'Kept from yesterday', 'Kept from Mon 4 May', 'By Thu 7 May']);
  assert.match(says({ serious: true }, addDays(day, 3)), /^Overdue/);
});

test('a to-do can move in one tap, but not to the day it has', () => {
  const labels = (due: string | null, now: string) => daysToMove(due, now).map((d) => `${d.label} ${d.day.slice(8)}`);
  assert.deepEqual(labels('2026-03-11', '2026-03-10'), ['Today 10', 'This weekend 14', 'Next Monday 16', 'In a week 17']); // a Tuesday
  assert.deepEqual(labels(null, '2026-03-14'), ['Today 14', 'Tomorrow 15', 'Next Monday 16', 'In a week 21']);
  assert.deepEqual(labels(null, '2026-03-15'), ['Today 15', 'Tomorrow 16', 'In a week 22']);
});
