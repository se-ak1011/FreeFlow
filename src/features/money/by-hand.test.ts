import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MoneyItem } from '../../lib/types.ts';
import { notPaid, startByHand, toPay } from './by-hand.ts';
import { moneyNow } from './now.ts';

const now = '2026-05-10';
const bill = (more: Partial<MoneyItem> = {}): MoneyItem => ({ id: 'w', direction: 'out', title: 'Water', amount: 40, category: 'bills', repeats: 'monthly', starts_on: '2026-01-08', ends_on: null, paid_by: null, by_hand: true, paid_until: null, paid_on: null, ...more });
const open = (item: MoneyItem, to = '2026-05-31') => toPay([item], to).map((p) => p.day);

test('a bill stays open until someone says it is paid', () => {
  const water = bill({ paid_until: '2026-04-08' });
  assert.deepEqual(open(water, '2026-06-10'), ['2026-05-08', '2026-06-08']);
  assert.deepEqual(open({ ...water, paid_until: '2026-05-08' }), []);
  assert.deepEqual(open({ ...water, by_hand: false }), []);
  assert.deepEqual(open({ ...water, ...notPaid({ ...water, paid_until: '2026-05-08' }) }), ['2026-05-08']);
});

test('something that began long ago doesn’t owe years', () => {
  assert.deepEqual(open(bill(startByHand(bill(), now)), '2026-06-10'), ['2026-06-08']);
  assert.deepEqual(open(bill(startByHand({ repeats: 'once', starts_on: '2026-05-01' }, now))).length > 0, true);
});

test('money leaves the account when it is paid, not when it was due', () => {
  const at = (item: MoneyItem) => { const { current, outgoing } = moneyNow({ balance: 500, balance_on: '2026-05-06' }, [item], [], now); return [current, outgoing]; };
  assert.deepEqual(at(bill({ by_hand: false })), [460, 0]);
  assert.deepEqual(at(bill({ paid_until: '2026-04-08' })), [500, 40]);
  assert.deepEqual(at(bill({ paid_until: '2026-05-08', paid_on: '2026-05-10' })), [460, 0]);
  // Paid ahead, before the balance was filled in.
  assert.deepEqual(at(bill({ paid_until: '2026-05-08', paid_on: '2026-05-03' })), [500, 0]);
});
