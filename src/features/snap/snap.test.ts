import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ShoppingList, SnapItem } from '../../lib/types.ts';
import { draftsFrom, inShort, lacks, stepOf, type Shop } from './snap.ts';

const now = '2026-05-10';
const shops: Shop[] = [{ id: 'x', name: 'Bakery', tax_rate: 30 }];
const ids = { me: 'a', partner: { id: 'b', name: 'Ben' }, relationshipId: 'rel' };
const item = (more: Partial<SnapItem>): SnapItem => ({ kind: 'task', title: 'Reply to school', details: null, day: null, time: null, until: null, repeats: null, amount: null, category: null, business: null, who: null, paid: null, share: null, unsure: false, photo: null, ...more });
const from = { ids, lists: [{ id: 'l1', name: 'Food', shopping_items: [] } as unknown as ShoppingList], shops };
const values = (more: Partial<SnapItem>, other = from) => stepOf(item(more), other, now)?.values;

test('what misses something waits until it is filled in', () => {
  assert.deepEqual(draftsFrom([item({ kind: 'event' }), item({ kind: 'event', day: '2026-05-01' }), item({ kind: 'bill' }), item({ kind: 'bill', amount: 5 }), item({})], shops, now).map((d) => d.on), [false, false, false, true, true]);
  assert.equal(lacks(item({ kind: 'earned', amount: 5 }), now), 'Which business is it for?');
  assert.equal(stepOf(item({ kind: 'bill' }), from, now), null);
});

test('a bill goes out, also when it is late, and income comes in on its own day', () => {
  assert.deepEqual(values({ kind: 'bill', title: 'Water', amount: 42.5, day: '2026-05-20', category: 'bills' }), { relationship_id: 'rel', direction: 'out', title: 'Water', amount: 42.5, category: 'bills', repeats: 'once', starts_on: '2026-05-20', ends_on: null, paid_by: null, by_hand: true });
  assert.equal(values({ kind: 'bill', amount: 5, day: '2026-05-01', category: 'salary' })?.starts_on, now);
  assert.deepEqual([{ auto: true }, { repeats: 'monthly' as const }, { repeats: 'monthly' as const, auto: false }].map((m) => values({ kind: 'bill', amount: 5, ...m })?.by_hand), [false, false, true]);
  assert.equal(values({ kind: 'bill', amount: 5, category: 'salary' })?.category, 'other');
  assert.deepEqual(values({ kind: 'income', title: 'Salary', amount: 1800, day: '2026-04-30', category: 'salary', repeats: 'monthly' }), { relationship_id: 'rel', direction: 'in', title: 'Salary', amount: 1800, category: 'salary', repeats: 'monthly', starts_on: '2026-04-30', ends_on: null, paid_by: 'a' });
  assert.equal(values({ kind: 'income', amount: 5, who: 'partner' })?.paid_by, 'b');
  const flat = { ...from, ids: { ...ids, own: 'mine', couple: false } };
  assert.deepEqual([values({ kind: 'income', amount: 5 }, flat)?.relationship_id, values({ kind: 'income', amount: 5 }, flat)?.paid_by, values({}, flat)?.relationship_id], ['mine', null, 'mine']);
});

test('for a business, with what goes in the tax pot', () => {
  const earned = item({ kind: 'earned', title: 'Market', amount: 200, day: '2026-05-08', business: 'bakery ' });
  assert.deepEqual(values(earned), { business_id: 'x', direction: 'in', title: 'Market', amount: 200, happened_on: '2026-05-08', category: 'sales', paid: true, tax_rate: 30, business_share: 100, receipt_path: null, needs_review: false });
  assert.match(inShort(earned, shops, now), /^Bakery: money in, £200, .*£60 of it for the tax pot$/);
  assert.equal(values({ ...earned, paid: false })?.paid, false);
  const spent = values({ kind: 'spent', title: 'Flour mill', amount: 12, business: 'Bakery', category: 'stock', share: 50, day: '2026-06-01' });
  assert.deepEqual([spent?.direction, spent?.happened_on, spent?.category, spent?.business_share, spent?.tax_rate, spent?.needs_review], ['out', now, 'stock', 50, 0, true]);
  assert.equal(stepOf(item({ kind: 'event', title: 'Fair', day: '2026-05-12', business: 'Bakery' }), from, now)?.table, 'business_events');
  assert.equal(stepOf(item({ kind: 'todo', business: 'Bakery' }), from, now)?.table, 'business_tasks');
});

test('one business needs no question, and without one nothing is for it', () => {
  assert.equal(draftsFrom([item({ kind: 'spent', amount: 3 })], shops, now)[0].business, 'Bakery');
  assert.deepEqual(draftsFrom([item({ kind: 'spent', amount: 3 }), item({ kind: 'earned', amount: 3, business: 'Other' }), item({ kind: 'todo' })], [], now).map((d) => [d.kind, d.business]), [['income', null], ['task', null]]);
});

test('things to do and to buy go where they always go', () => {
  assert.equal(stepOf(item({ kind: 'shopping', title: 'Milk' }), from, now)?.values.list_id, 'l1');
  assert.equal(values({ day: '2026-05-01' })?.due_on, now);
  assert.equal(values({ kind: 'event', title: 'Dentist', day: '2026-05-12', time: '10:15', until: '10:45' })?.end_time, '10:45');
});
