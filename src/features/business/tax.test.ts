import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BusinessEntry } from '../../lib/types.ts';
import { taxPot, taxYear } from './tax.ts';

const entry = (values: Partial<BusinessEntry>): BusinessEntry => ({
  id: 'x', business_id: 'b', direction: 'in', title: 't', amount: 100, happened_on: '2026-05-01', category: 'sales',
  paid: true, tax_rate: 30, business_share: 100, receipt_path: null, needs_review: false, ...values,
});

test('the tax year turns on 6 April', () => {
  assert.deepEqual(taxYear('2026-04-05'), { from: '2025-04-06', to: '2026-04-05', label: '2025/26' });
  assert.deepEqual(taxYear('2026-04-06'), { from: '2026-04-06', to: '2027-04-05', label: '2026/27' });
  assert.equal(taxYear('2099-12-31').label, '2099/00');
});

test('the pot keeps the rate each payment had, and leaves out unpaid and earlier income', () => {
  const pot = taxPot([
    entry({ amount: 1000 }), entry({ amount: 200, tax_rate: 20 }), entry({ amount: 500, paid: false }),
    entry({ amount: 900, happened_on: '2026-04-05' }),
    entry({ direction: 'out', amount: 50.5, business_share: 50 }), entry({ direction: 'out', amount: 100, needs_review: true }),
    entry({ direction: 'out', amount: 40, business_share: 0 }),
  ], 30, '2026-06-01');
  assert.equal(pot.pot, 340);
  assert.equal(pot.income, 1200);
  assert.equal(pot.waiting, 500);
  assert.equal(pot.expenses, 125.25);
  assert.equal(pot.profit, 1074.75);
  assert.equal(pot.estimate, 322.43);
  assert.equal(pot.toReview, 1);
});

test('looks ahead at the current pace, and a loss means no tax', () => {
  assert.equal(taxPot([entry({ amount: 100 })], 30, '2026-05-02').yearIncome, 1217);
  const loss = taxPot([entry({ direction: 'out' })], 30, '2026-06-01');
  assert.deepEqual([loss.profit, loss.estimate, loss.yearTax], [0, 0, 0]);
});
