import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MoneyItem, Pot, Wish } from '../../lib/types.ts';
import { leftOver, monthsLater, planWishes, putAside, readyOn, until } from './wishes.ts';

const now = '2026-05-10';
const wish = (id: string, price: number, place: number, horizon: Wish['horizon'] = 'present'): Wish => ({ horizon, id, title: id, price, note: '', for_id: null, place, bought_at: null });
const item = (direction: 'in' | 'out', amount: number, category = 'other'): MoneyItem => ({ id: '', direction, title: '', amount, category, repeats: 'monthly', starts_on: '2026-01-01', ends_on: null, paid_by: null });

test('each thing waits for the ones above it, and can say when it would come if it were first', () => {
  const plan = planWishes([wish('laptop', 900, 2), wish('shoes', 60, 0), wish('bike', 400, 1)], { monthly: 200, aside: 100, on: now }, now);
  assert.deepEqual(plan.map((p) => [p.wish.id, p.day, p.first]), [['shoes', now, now], ['bike', '2026-07-10', '2026-07-10'], ['laptop', '2026-12-10', '2026-09-10']]);
  assert.deepEqual(plan.map((p) => p.share), [1, 0.1, 0]);
});

test('what is for now comes before what is for later', () => {
  const plan = planWishes([wish('house', 30_000, 0, 'generations'), wish('bike', 400, 0, 'future'), wish('laptop', 900, 5)], { monthly: 500, aside: 0, on: now }, now);
  assert.deepEqual(plan.map((p) => [p.wish.id, p.day]), [['laptop', '2026-07-10'], ['bike', '2026-08-10'], ['house', '2031-08-10']]);
});

test('money put aside grows by itself every month since it was filled in', () => {
  assert.deepEqual(putAside(50, '2026-02-15', 100, now), { monthly: 100, aside: 250, on: '2026-04-15' });
  // The next hundred comes on 15 May, not a month from today.
  assert.equal(readyOn(300, putAside(50, '2026-02-15', 100, now), now), '2026-05-15');
  assert.deepEqual(putAside(50, null, 100, now), { monthly: 100, aside: 50, on: now });
});

test('without money for it there is no date', () => {
  assert.equal(readyOn(60, { monthly: 0, aside: 0, on: now }, now), null);
  assert.equal(readyOn(1_000_000, { monthly: 10, aside: 0, on: now }, now), null);
  assert.equal(readyOn(60, { monthly: 0, aside: 60, on: now }, now), now);
});

test('what is left over leaves bills and savings alone', () => {
  const items = [item('in', 2000), item('out', 1500.5), item('out', 100, 'savings')];
  assert.equal(leftOver(items, [], now), 399);
  assert.equal(leftOver(items, [{ monthly: 300 } as Pot], now), 199);
  assert.equal(leftOver([item('out', 10)], [], now), 0);
});

test('months end well, and waiting is said in words', () => {
  assert.equal(monthsLater('2026-01-31', 1), '2026-02-28');
  assert.equal(monthsLater('2026-11-30', 3), '2027-02-28');
  assert.deepEqual(['2026-05-10', '2026-05-11', '2026-05-15', '2026-06-10', '2026-07-10', '2027-05-10', '2028-11-10'].map((d) => until(d, now)),
    ['now', 'tomorrow', 'in 5 days', 'in about 4 weeks', 'in about 2 months', 'in about 12 months', 'in about 2½ years']);
});
