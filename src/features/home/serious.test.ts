import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays } from '../../lib/dates.ts';
import { alarmOf, alarmText, isSerious } from './serious.ts';

const now = '2026-05-10';
const task = (title: string, days: number | null = 0, more = {}) => ({ title, due_on: days === null ? null : addDays(now, days), ...more });

test('knows what is trouble when it is late, unless someone says otherwise', () => {
  for (const title of ['Tax return', 'Pay council tax', 'Send VAT to HMRC', 'Book the MOT', 'Parking fine', 'Renew passport', 'Pay the rent', 'Car insurance']) assert.equal(isSerious(task(title)), true, title);
  for (const title of ['Laundry', 'Taxi to the airport', 'Motivation letter', 'Fine-tune the logo', 'Rent a film', 'Advice for Mia']) assert.equal(isSerious(task(title)), false, title);
  assert.equal(isSerious(task('Laundry', 0, { serious: true })), true);
  assert.equal(isSerious(task('Tax return', 0, { serious: false })), false);
  assert.equal(isSerious(task('Tax return', 0, { let_go: true })), false);
});

test('says so from a month before, and louder at the end', () => {
  assert.deepEqual([null, 40, 31, 9, 7, 2, 1, 0, -3].map((d) => alarmOf(task('Tax return', d), now)), [null, null, 'far', 'far', 'coming', 'coming', 'now', 'now', 'late']);
  assert.equal(alarmOf(task('Laundry', -3), now), null);
  assert.match(alarmText(addDays(now, -1), now), /^1 day late/);
  assert.match(alarmText(addDays(now, 3), now), /^3 days left/);
});
