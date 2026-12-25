import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MoneyItem, Pot } from '../../lib/types.ts';
import { averageMonth, enoughFor, grown, ideas, monthlyIn, monthsBetween, outlook, potAfter, spendable, targetPlan, worth, yearsUntil } from './plans.ts';

const pot = (kind: string, balance: number, monthly = 0, growth = 0, more: Partial<Pot> = {}): Pot =>
  ({ id: kind, kind, title: kind, balance, monthly, growth, target: null, target_on: null, owner_id: null, horizon: 'future', ...more });
const item = (direction: 'in' | 'out', amount: number, more: Partial<MoneyItem> = {}): MoneyItem =>
  ({ id: `${direction}${amount}`, direction, title: 'x', amount, category: 'other', repeats: 'monthly', starts_on: '2026-01-01', ends_on: null, paid_by: null, ...more });
const near = (a: number, b: number, by = 1) => assert.ok(Math.abs(a - b) <= by, `${a} is not near ${b}`);
const nothing = { now: 0, monthly: 0 };

test('growth: once a year for a lump sum, and month by month for what is added', () => {
  near(grown(1000, 0, 5, 12), 1050, 0.001);
  near(grown(1000, 0, 5, 120), 1628.89, 0.01);
  assert.equal(grown(100, 10, 0, 12), 220);
  // By hand: 100 a month for a year at 5% a year.
  let byHand = 0;
  for (let m = 0; m < 12; m++) byHand = byHand * 1.05 ** (1 / 12) + 100;
  near(grown(0, 100, 5, 12), byHand, 0.0001);
});

test('a Lifetime ISA gets a quarter on top, up to its limit', () => {
  assert.equal(monthlyIn(pot('lisa', 0, 100)), 125);
  near(monthlyIn(pot('lisa', 0, 1000)), 1000 + 1000 / 12, 0.001);
  assert.equal(monthlyIn(pot('ss_isa', 0, 100)), 100);
});

test('a debt counts below zero and never goes above it', () => {
  assert.equal(worth([pot('savings', 500), pot('debt', 200)]), 300);
  assert.equal(potAfter(pot('debt', 1200, 100), 6), -600);
  assert.equal(potAfter(pot('debt', 1200, 100), 24), 0);
});

test('only investments have a cautious and a hopeful guess', () => {
  const [, year] = outlook([pot('ss_isa', 1000, 0, 5), pot('savings', 1000, 0, 3)], 1, nothing, false);
  near(year.low, 1020 + 1030, 0.001); near(year.likely, 1050 + 1030, 0.001); near(year.high, 1080 + 1030, 0.001);
  assert.equal(year.paid, 2000);
  near(outlook([pot('savings', 1020)], 1, nothing, true)[1].likely, 1000, 0.001);
  near(outlook([], 1, { now: 1000, monthly: 0 }, false)[1].likely, 1050, 0.001);
});

test('the home, its mortgage and what is for the children are not money to live on', () => {
  assert.deepEqual(spendable([pot('home', 1), pot('mortgage', 1), pot('junior_isa', 1), pot('pension', 1), pot('debt', 1)]).map((p) => p.kind), ['pension', 'debt']);
});

test('an average month spreads yearly costs and leaves out what is over, one-off or saved', () => {
  const items = [item('in', 2000), item('out', 120, { repeats: 'yearly' }), item('out', 500), item('out', 50, { ends_on: '2026-02-01' }), item('out', 999, { repeats: 'once' }), item('out', 200, { category: 'savings' }), item('out', 70, { starts_on: '2027-01-01' })];
  assert.deepEqual(averageMonth(items, '2026-06-01'), { incoming: 2000, outgoing: 510, saving: 200 });
});

test('how much is enough, and when', () => {
  assert.equal(enoughFor(1000, 4), 300_000);
  assert.equal(yearsUntil([pot('savings', 100)], 50), 0);
  assert.equal(yearsUntil([pot('savings', 0, 100, 2)], 6000), 6);
  assert.equal(yearsUntil([pot('savings', 100)], 5000), null);
});

test('a target says when it is reached and what it takes to be on time', () => {
  assert.equal(monthsBetween('2026-01-15', '2027-01-15'), 12);
  assert.equal(monthsBetween('2026-01-15', '2026-02-14'), 0);
  const plan = targetPlan(pot('savings', 2000, 100, 0, { target: 5000, target_on: '2028-01-01' }), '2026-01-01');
  assert.deepEqual(plan, { share: 0.4, months: 30, needed: 125 });
  assert.equal(targetPlan(pot('savings', 0, 0, 0, { target: 100 }), '2026-01-01').months, null);
});

test('ideas follow from the numbers', () => {
  const ids = (items: MoneyItem[], pots: Pot[], now = '2026-12-01') => ideas(items, pots, now).map((i) => i.id);
  assert.equal(ids([item('in', 1000), item('out', 1200)], [])[0], 'short');
  const first = ids([item('in', 3000), item('out', 1000)], [pot('debt', 1000, 0, 25), pot('savings', 100, 50)]);
  assert.deepEqual(first.slice(0, 3), ['debt-debt', 'net', 'free']);
  assert.ok(!ids([item('in', 3000), item('out', 1000)], [pot('savings', 3000, 2000)]).some((i) => i === 'net' || i === 'free'));
  assert.ok(ids([], [pot('ss_isa', 0, 1000, 5, { owner_id: 'a' }), pot('cash_isa', 0, 800, 3, { owner_id: 'a' })]).includes('over'));
  assert.ok(!ids([], [pot('ss_isa', 0, 1000, 5, { owner_id: 'a' }), pot('cash_isa', 0, 800, 3, { owner_id: 'b' })]).includes('over'));
});
