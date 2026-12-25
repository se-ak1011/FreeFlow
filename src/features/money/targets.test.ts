import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MoneyItem, Pot } from '../../lib/types.ts';
import { leftOver, monthsLater, targetText, until } from './targets.ts';

const now = '2026-05-10';
const item = (direction: 'in' | 'out', amount: number, category = 'other'): MoneyItem => ({ id: '', direction, title: '', amount, category, repeats: 'monthly', starts_on: '2026-01-01', ends_on: null, paid_by: null });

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

test('a target says when you get there, also before you put anything in', () => {
  const target = (more: Partial<Pot>): Pot => ({ id: '', kind: 'savings', title: '', balance: 0, monthly: 0, growth: 0, target: 900, target_on: null, owner_id: null, horizon: 'present', ...more });
  const say = (more: Partial<Pot>, free = 0) => targetText(target(more), free, now);
  assert.equal(say({ balance: 900 }), 'You’re there!');
  assert.equal(say({ monthly: 300 }), 'At this pace in about 3 months, August 2026.');
  assert.equal(say({}), 'Add a monthly amount to see when you’ll get there.');
  assert.equal(say({}, 450), 'With the £450 a month that’s left over: in about 2 months, July 2026.');
  assert.match(say({ monthly: 100, target_on: '2026-08-10' }), /^£300 a month gets you there by .*Aug.* Now it’s £100\.$/);
  assert.match(say({ monthly: 300, target_on: '2026-12-10' }), /, in time\.$/);
});
