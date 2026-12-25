import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays } from '../../lib/dates.ts';
import { lengthOf, lengths, todoForecast, todoUrgency, withLength } from './limits.ts';

const day = '2026-05-04';
const make = (days: number) => ({ ...withLength(days, day), start_urgency: 'green' as const });
/** Days left when it turns orange, and red. */
const turns = (days: number) => ['orange', 'red'].map((color) => {
  for (let left = days; left >= 0; left--) if (todoUrgency(make(days), addDays(day, days - left)) === color) return left;
  return null;
});

test('the colours keep pace with how long it may take', () => {
  assert.deepEqual(lengths.map((l) => turns(l.value)), [[3, 1], [10, 3], [31, 9], [60, 14]]);
  assert.deepEqual(turns(730), [60, 14]);
  assert.deepEqual(turns(1), [null, 0]);
});
test('late stays red, and it never goes down from how it was set', () => {
  assert.equal(todoUrgency(make(30), addDays(day, 40)), 'red');
  assert.equal(todoUrgency({ ...make(182), start_urgency: 'orange' }, addDays(day, 5)), 'orange');
  assert.equal(todoUrgency({ due_on: null, limit_from: null, start_urgency: 'green' }, '2030-01-01'), 'green');
});
test('knows which length was chosen, and says when it changes', () => {
  assert.deepEqual(lengths.map((l) => lengthOf(make(l.value))), lengths.map((l) => l.value));
  assert.equal(lengthOf({ ...make(12) }), 'date');
  assert.match(todoForecast(make(30), day), /^Turns orange .*24 May.*, then red .*31 May/);
});
