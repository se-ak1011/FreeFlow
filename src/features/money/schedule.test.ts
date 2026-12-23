import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAmount, pounds, sum } from '../../lib/money.ts';
import type { MoneyItem } from '../../lib/types.ts';
import { monthRange, paymentDates } from './schedule.ts';

const dates = (repeats: MoneyItem['repeats'], starts_on: string, from: string, to: string, ends_on: string | null = null) =>
  paymentDates({ repeats, starts_on, ends_on }, from, to);

test('monthly payments keep to the end of short months', () => {
  assert.deepEqual(dates('monthly', '2026-01-31', '2026-02-01', '2026-04-30'), ['2026-02-28', '2026-03-31', '2026-04-30']);
});
test('nothing before the first payment or after the last', () => {
  assert.deepEqual(dates('monthly', '2026-03-10', '2026-01-01', '2026-06-30', '2026-04-30'), ['2026-03-10', '2026-04-10']);
  assert.deepEqual(dates('weekly', '2026-03-10', '2026-02-01', '2026-03-20'), ['2026-03-10', '2026-03-17']);
});
test('weekly payments stay on their weekday, across the clock change', () => {
  assert.deepEqual(dates('weekly', '2026-01-02', '2026-03-23', '2026-04-05'), ['2026-03-27', '2026-04-03']);
});
test('quarterly, yearly and one-off payments', () => {
  assert.deepEqual(dates('quarterly', '2025-11-30', '2026-01-01', '2026-12-31'), ['2026-02-28', '2026-05-30', '2026-08-30', '2026-11-30']);
  assert.deepEqual(dates('yearly', '2024-02-29', '2025-01-01', '2028-12-31'), ['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
  assert.deepEqual(dates('yearly', '2024-06-01', '2026-05-01', '2026-05-31'), []);
  assert.deepEqual(dates('once', '2026-05-05', '2026-05-01', '2026-05-31'), ['2026-05-05']);
});
test('month range', () => assert.deepEqual(monthRange('2028-02'), ['2028-02-01', '2028-02-29']));
test('amounts', () => {
  assert.deepEqual([1234567.5, 12, 0.05, -3.2, 0].map(pounds), ['£1,234,567.50', '£12', '£0.05', '-£3.20', '£0']);
  assert.deepEqual(['1,234.50', '£12', '9,99', '1.234.5', '', '0', '-4', 'abc', '12.345'].map(parseAmount), [1234.5, 12, 9.99, null, null, null, null, null, null]);
  assert.equal(sum([0.1, 0.2, 10.99]), 11.29);
});
