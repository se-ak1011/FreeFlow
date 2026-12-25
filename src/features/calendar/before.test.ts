import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leadsFor, limitBefore, nextTime } from './before.ts';

const valentine = '2027-02-14';

test('tasks for an event are due before it, as far as there is time', () => {
  assert.deepEqual(limitBefore(valentine, null, '2027-01-20'), { due_on: '2027-02-11', limit_from: '2027-01-20', lead: 3 });
  assert.equal(limitBefore(valentine, 7, '2027-01-20').due_on, '2027-02-07');
  assert.equal(limitBefore(valentine, 7, '2027-02-10').due_on, '2027-02-11');
  assert.equal(limitBefore(valentine, null, '2027-02-12').due_on, '2027-02-13');
  assert.equal(limitBefore(valentine, null, valentine).due_on, valentine);
  assert.equal(limitBefore(valentine, 3, '2027-02-15').due_on, null);
  assert.deepEqual(leadsFor(valentine, '2027-02-11').map((l) => l.value), [3, 1, 0]);
});

test('something that comes back is about the next time', () => {
  const birthday = { event_date: '1990-03-05', repeats: 'yearly' as const, repeats_until: null };
  assert.equal(nextTime(birthday, '2027-01-20'), '2027-03-05');
  assert.equal(nextTime(birthday, '2027-03-06'), '2028-03-05');
  assert.equal(nextTime({ ...birthday, event_date: '2029-03-05' }, '2027-01-20'), '2029-03-05');
  assert.equal(nextTime({ ...birthday, repeats: 'once' }, '2027-01-20'), '1990-03-05');
});
