import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MoneyItem, Pot, Thought } from '../../lib/types.ts';
import { changesFrom, longWait, numbers, refFor, spoken } from './think.ts';

const now = '2026-05-10';
const pot = (id: string, more: Partial<Pot> = {}): Pot => ({ id, kind: 'savings', title: id, balance: 0, monthly: 0, growth: 0, target: 500, target_on: null, owner_id: null, horizon: 'present', ...more });
const item = (direction: 'in' | 'out', amount: number, title: string): MoneyItem => ({ id: title, direction, title, amount, category: 'other', repeats: 'monthly', starts_on: '2026-01-01', ends_on: null, paid_by: null });
const items = [item('in', 1000, 'Wages'), item('out', 900, 'Secret club')];
const pots = [pot('Card', { kind: 'debt', balance: 300, growth: 24, monthly: 20, target: null }), pot('Laptop', { monthly: 50 }), pot('Boiler', { monthly: 10, owner_id: 'b' })];
const wish = (...changes: NonNullable<Thought['suggestion']>['changes']) => ({ why: '', changes });

test('Flow gets the totals and the targets, and no separate bills', () => {
  const said = numbers({ items, pots, business: { incoming: 0, outgoing: 0, tax: 0 } }, () => 'Ben', now);
  assert.match(said, /£1,000 comes in, £900 goes out/);
  assert.match(said, /Going into savings: £60 a month\. Left over after that: £20 a month/);
  assert.match(said, /They owe: Card, £300 at 24%/);
  assert.match(said, /T1: Laptop\. Costs £500.*in about 10 months/);
  assert.match(said, /T2: Boiler.*Belongs to Ben/);
  assert.doesNotMatch(said, /Secret club|businesses/);
  assert.equal(refFor(pots, 'Boiler'), 'T2');
  assert.equal(refFor(pots, null), null);
});

test('a suggestion becomes changes that say what they do', () => {
  assert.deepEqual(changesFrom(wish({ target: 'T1', page: 'future', monthly: 0 }, { target: 'T2', page: null, monthly: 60 }), items, pots, now), [
    { id: 'Laptop', title: 'Laptop', horizon: 'future', monthly: 0, said: ['Now → Later', '£50 → £0 a month'] },
    { id: 'Boiler', title: 'Boiler', horizon: 'present', monthly: 60, said: ['£10 → £60 a month'] },
  ]);
  assert.deepEqual(changesFrom(null, items, pots, now), []);
});

test('and not if it is wrong or more than there is', () => {
  const none = (...changes: Parameters<typeof wish>) => assert.deepEqual(changesFrom(wish(...changes), items, pots, now), []);
  none({ target: 'T9', page: 'future', monthly: null });
  none({ target: 'T1', page: 'future', monthly: -5 });
  none({ target: 'T1', page: null, monthly: 71 });
  none({ target: 'T1', page: 'present', monthly: 50 });
  assert.equal(changesFrom(wish({ target: 'T1', page: null, monthly: 70 }), items, pots, now).length, 1);
});

test('a long wait is a year, or never, or too late', () => {
  assert.equal(longWait(pot('a', { monthly: 50 }), 0, now), false);
  assert.equal(longWait(pot('a', { monthly: 20 }), 0, now), true);
  assert.equal(longWait(pot('a'), 0, now), true);
  assert.equal(longWait(pot('a'), 100, now), false);
  assert.equal(longWait(pot('a', { monthly: 50, target_on: '2026-08-10' }), 0, now), true);
  assert.equal(longWait(pot('a', { balance: 500 }), 0, now), false);
});

test('Flow hears what became of its suggestion', () => {
  const thought: Thought = { reply: 'It can wait.', question: null, answers: [], suggestion: wish({ target: 'T1', page: 'future', monthly: null }), safety: null };
  const changes = changesFrom(thought.suggestion, items, pots, now);
  assert.match((spoken([{ from: 'flow', thought, changes, taken: true }])[0]).text, /Laptop: Now → Later.*They accepted it/);
  assert.match((spoken([{ from: 'flow', thought, changes }])[0]).text, /have not accepted/);
  assert.equal(spoken(Array(40).fill({ from: 'me', text: 'x' })).length, 30);
});
