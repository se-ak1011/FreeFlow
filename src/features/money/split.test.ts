import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SplitBill } from '../../lib/types.ts';
import { sum } from '../../lib/money.ts';
import { paymentsBetween } from './schedule.ts';
import { between, countsFrom, duesOf, myParts, openDues, partsOf } from './split.ts';

const bill = (more: Partial<SplitBill>): SplitBill => ({ id: 'r', title: 'Rent', category: 'home', amount: 900, repeats: 'monthly', starts_on: '2026-10-01', ends_on: null, paid_by: 'dina', payer_share: 50, created_at: '2026-10-01T09:00:00Z', dues: [], ...more });

test('the two parts are always the whole bill', () => {
  assert.deepEqual(partsOf({ payer_share: 50 }, 33.33), { payer: 16.66, other: 16.67 });
  assert.deepEqual(partsOf({ payer_share: 60 }, 900), { payer: 540, other: 360 });
  assert.deepEqual(partsOf({ payer_share: 0 }, 20), { payer: 0, other: 20 });
  for (const share of [0, 12.5, 33.33, 50, 66.67, 100]) for (const amount of [0.01, 9.99, 33.33, 1234.56]) {
    const { payer, other } = partsOf({ payer_share: share }, amount);
    assert.equal(sum([payer, other]), amount);
  }
});

test('what is open is what came and was not paid back, for both the same', () => {
  const bills = [
    bill({ dues: [{ due_on: '2026-10-01', amount: null, settled_at: '2026-10-03T09:00:00Z' }] }),
    bill({ id: 'e', title: 'Electricity', amount: 60, paid_by: 'eli', starts_on: '2026-11-15', dues: [{ due_on: '2026-11-15', amount: 80, settled_at: null }] }),
  ];
  const open = openDues(bills, '2026-12-10');
  assert.deepEqual(open.map((d) => `${d.bill.title} ${d.day} ${d.due}`), ['Rent 2026-11-01 450', 'Electricity 2026-11-15 40', 'Rent 2026-12-01 450']);
  assert.equal(between(open, 'dina'), 860);
  assert.equal(between(open, 'eli'), -860);
  assert.equal(between([], 'eli'), 0);
});

test('a bill that began long ago counts from about when it was written down', () => {
  const old = bill({ starts_on: '2020-01-01', created_at: '2026-12-10T09:00:00Z' });
  assert.equal(countsFrom(old), '2026-11-09');
  assert.deepEqual(openDues([old], '2026-12-10').map((d) => d.day), ['2026-12-01']);
});

test('my part goes out of my own money, also when one time was different', () => {
  const bills = [bill({ payer_share: 60, dues: [{ due_on: '2026-12-01', amount: 1000, settled_at: null }, { due_on: '2026-11-01', amount: 900, settled_at: '2026-11-02T09:00:00Z' }] })];
  const month = (me: string, m: string) => sum(paymentsBetween(myParts(bills, me), `${m}-01`, `${m}-28`).map((p) => p.item.amount));
  assert.deepEqual([month('dina', '2026-11'), month('dina', '2026-12'), month('dina', '2027-01')], [540, 600, 540]);
  assert.deepEqual([month('eli', '2026-11'), month('eli', '2026-12'), month('eli', '2027-01')], [360, 400, 360]);
  assert.equal(new Set(myParts(bills, 'eli').map((i) => i.id)).size, 2);
  assert.deepEqual(myParts([bill({ payer_share: 100 })], 'eli'), []);
});

test('a bill that stopped, or came once, is not asked for again', () => {
  assert.equal(duesOf(bill({ ends_on: '2026-10-31' }), '2026-10-01', '2027-10-01').length, 1);
  assert.equal(duesOf(bill({ repeats: 'once' }), '2026-10-01', '2027-10-01').length, 1);
});
