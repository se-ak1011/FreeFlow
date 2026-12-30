import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays } from '../../lib/dates.ts';
import { todoForecast, todoUrgency } from './limits.ts';

const day = '2026-05-04';
const make = (days: number, title = 'VAT return') => ({ title, due_on: addDays(day, days), limit_from: day, start_urgency: 'green' as const });
/** Days left when it turns orange, and red. */
const turns = (days: number) => ['orange', 'red'].map((color) => {
  for (let left = days; left >= 0; left--) if (todoUrgency(make(days), addDays(day, days - left)) === color) return left;
  return null;
});

test('the colours of a deadline keep pace with how long it may take', () => {
  assert.deepEqual([7, 30, 91, 182, 730].map(turns), [[3, 1], [10, 3], [31, 9], [60, 14], [60, 14]]);
  assert.match(todoForecast(make(30), day), /^Turns orange .*24 May.*, then red .*31 May/);
  assert.equal(todoUrgency(make(30), addDays(day, 40)), 'red');
});
test('anything else stays as it was set', () => {
  assert.equal(todoUrgency(make(30, 'Call a supplier'), addDays(day, 40)), 'green');
});
