import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MoneyItem } from '../../lib/types.ts';
import { moneyNow, parseBalance } from './now.ts';

const item = (title: string, direction: 'in' | 'out', amount: number, starts_on: string, repeats: MoneyItem['repeats'] = 'monthly') => ({ id: title, title, direction, amount, starts_on, repeats, ends_on: null, category: '', paid_by: null }) as unknown as MoneyItem;
const items = [item('Pay', 'in', 2000, '2026-01-28'), item('Rent', 'out', 900, '2026-01-01'), item('Phone', 'out', 20, '2026-01-15')];

test('what is still to come this month doesn’t count today', () => {
  const m = moneyNow({ balance: null, balance_on: null }, items, [], '2026-03-15');
  assert.deepEqual(m, { current: null, moved: false, incoming: 2000, outgoing: 0 });
});
test('the balance moves along with what was planned since', () => {
  assert.equal(moneyNow({ balance: 1000, balance_on: '2026-03-15' }, items, [], '2026-03-15').current, 1000);
  assert.equal(moneyNow({ balance: 1000, balance_on: '2026-03-14' }, items, [], '2026-03-15').current, 980);
  assert.equal(moneyNow({ balance: 1000, balance_on: '2026-03-14' }, items, [], '2026-04-02').current, 2080);
});
test('a business counts too, once it is paid', () => {
  const entry = { direction: 'in', amount: 50, happened_on: '2026-03-20', paid: true, tax_rate: 0 };
  const work = [{ business_entries: [entry, { ...entry, paid: false }] }] as never;
  assert.equal(moneyNow({ balance: 10, balance_on: '2026-03-18' }, [], work, '2026-03-21').current, 60);
});
test('a balance can be nothing or less', () => {
  for (const [text, value] of [['1,240.50', 1240.5], ['-35', -35], ['0', 0], ['£0.00', 0], ['', null], ['abc', null], ['- £12', -12]] as const) assert.equal(parseBalance(text), value, text);
});
