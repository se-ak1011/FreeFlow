import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays } from '../../lib/dates.ts';
import type { Urgency } from '../../theme.ts';
import { daysToMove, forecast, limitOf, urgencyNow, withLimit } from './limits.ts';

const day = '2026-05-04';
const colors = (days: number, start: Urgency = 'green') => Array.from({ length: days + 2 }, (_, i) =>
  urgencyNow({ due_on: addDays(day, days), limit_from: day, start_urgency: start }, addDays(day, i))[0]).join('');

test('three days change every day, a week every two days', () => {
  assert.equal(colors(3), 'gorrr');
  assert.equal(colors(7), 'ggoooorrr');
});
test('a date far away stays green until it comes near', () => assert.equal(colors(10), 'gggggoooorrr'));
test('it only goes up from how you set it', () => {
  assert.equal(colors(7, 'orange'), 'oooooorrr');
  assert.equal(colors(3, 'red'), 'rrrrr');
});
test('without a limit it stays, and for today it is urgent', () => {
  assert.equal(urgencyNow({ due_on: null, limit_from: null, start_urgency: 'orange' }, '2030-01-01'), 'orange');
  assert.equal(urgencyNow({ due_on: day, limit_from: day, start_urgency: 'green' }, day), 'red');
});
test('a new limit starts again', () => {
  const later = addDays(day, 6);
  assert.equal(urgencyNow({ ...withLimit(3, later), start_urgency: 'green' }, later), 'green');
});
test('knows which limit was chosen, and says when it changes', () => {
  assert.deepEqual([3, 7].map((d) => limitOf({ ...withLimit(d as 3 | 7, day), start_urgency: 'green' })), [3, 7]);
  assert.equal(limitOf({ due_on: addDays(day, 5), limit_from: day, start_urgency: 'green' }), 'date');
  assert.deepEqual([day, addDays(day, 1)].map((now) => limitOf({ ...withLimit(0, day), start_urgency: 'red' }, now)), [0, 'date']);
  assert.equal(forecast({ ...withLimit(7, day), start_urgency: 'green' }, day), 'Turns orange Wed 6 May, then red Sun 10 May.');
  assert.equal(forecast({ ...withLimit(3, day), start_urgency: 'red' }, day), 'Stays red until it is done.');
});

test('a to-do can move in one tap, but not to the day it has', () => {
  const labels = (due: string | null, now: string) => daysToMove(due, now).map((d) => `${d.label} ${d.day.slice(8)}`);
  assert.deepEqual(labels('2026-03-11', '2026-03-10'), ['Today 10', 'This weekend 14', 'Next Monday 16', 'In a week 17']); // a Tuesday
  assert.deepEqual(labels(null, '2026-03-14'), ['Today 14', 'Tomorrow 15', 'Next Monday 16', 'In a week 21']);
  assert.deepEqual(labels(null, '2026-03-15'), ['Today 15', 'Tomorrow 16', 'In a week 22']);
});
