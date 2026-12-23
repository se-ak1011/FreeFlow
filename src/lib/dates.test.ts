import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, addMonths, dayLabel, daysBetween, monthGrid } from './dates.ts';

test('adds days across months, years and leap days', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('counts whole days across a daylight saving change', () => {
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(daysBetween('2026-10-26', '2026-10-24'), -2);
});

test('moves between months across a year', () => {
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
});

test('labels nearby days in words and adds the year only when it differs', () => {
  assert.equal(dayLabel('2026-05-10', '2026-05-10'), 'Today');
  assert.equal(dayLabel('2026-05-11', '2026-05-10'), 'Tomorrow');
  assert.equal(dayLabel('2026-05-09', '2026-05-10'), 'Yesterday');
  assert.doesNotMatch(dayLabel('2026-05-20', '2026-05-10'), /2026/);
  assert.match(dayLabel('2027-05-20', '2026-05-10'), /2027/);
});

test('lays out months in full Monday-first weeks', () => {
  const june = monthGrid('2026-06'); // 1 June 2026 is a Monday
  assert.equal(june[0][0], '2026-06-01');
  const feb = monthGrid('2026-02'); // 1 February 2026 is a Sunday
  assert.deepEqual(feb[0], [null, null, null, null, null, null, '2026-02-01']);
  assert.ok(feb.every((week) => week.length === 7));
});
