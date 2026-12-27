import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BusinessEntry } from '../../lib/types.ts';
import { businessMoney, ownMoney } from './household.ts';

const entry = (more: Partial<BusinessEntry>): BusinessEntry => ({ id: '', business_id: '', direction: 'in', title: '', amount: 100, happened_on: '2026-12-10', category: 'sales', paid: true, tax_rate: 30, business_share: 100, receipt_path: null, needs_review: false, ...more });

test('the household counts what businesses were paid and spent in a month', () => {
  const list = [{ business_entries: [entry({}), entry({ paid: false }), entry({ happened_on: '2026-11-30' })] }, { business_entries: [entry({ direction: 'out', amount: 25, business_share: 50 }), entry({ amount: 50, tax_rate: 20 })] }];
  assert.deepEqual(businessMoney(list, '2026-12-01', '2026-12-31'), { incoming: 150, outgoing: 25, tax: 40 });
  assert.deepEqual(businessMoney([], '2026-12-01', '2026-12-31'), { incoming: 0, outgoing: 0, tax: 0 });
});

test('a business that housemates run together is not anybody’s own money', () => {
  const list = [{ relationship_id: 'mine' }, { relationship_id: 'flat' }, { relationship_id: null }];
  assert.deepEqual(ownMoney(list, 'flat').map((b) => b.relationship_id), ['mine', null]);
  assert.equal(ownMoney(list, null).length, 3);
});
