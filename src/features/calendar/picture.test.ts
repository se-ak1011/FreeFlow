import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Entry } from './entries.ts';
import { fortnightOf, nextUp, signOf, toneOf } from './picture.ts';

const entry = (title: string, more: Partial<Entry> = {}) => ({ key: title, from: '2026-12-27', to: '2026-12-27', title, color: '#000', person: null, time: '', source: { kind: 'event' }, ...more }) as Entry;

test('two weeks start today, also over the new year, and pages follow on', () => {
  const now = '2026-12-27';
  assert.deepEqual([fortnightOf(now, now)[0], fortnightOf(now, now)[13]], ['2026-12-27', '2027-01-09']);
  assert.equal(fortnightOf('2027-01-09', now)[0], now);
  assert.equal(fortnightOf('2027-01-10', now)[0], '2027-01-10');
  assert.equal(fortnightOf('2026-12-26', now)[0], '2026-12-13');
});

test('things get the picture that fits', () => {
  const signs = ['Film night', 'Film the new candle', 'Post the photo', 'Physio', 'Ring the school', 'Food shopping', 'Something'].map((t) => signOf(entry(t)));
  assert.deepEqual(signs, ['film', 'video', 'send', 'activity', 'book-open', 'shopping-cart', 'calendar']);
  assert.equal(signOf(entry('Something', { source: { kind: 'task' } as Entry['source'] })), 'check-square');
});

test('tags keep their own shade, and without tags the kind of thing decides', () => {
  const tags = [{ id: 'a' }, { id: 'b' }];
  const tagged = (id: string) => toneOf(entry('x', { tag: { id, name: id, color: 'teal' } }), tags);
  assert.notEqual(tagged('a'), tagged('b'));
  assert.notEqual(toneOf(entry('Film the candle'), []), toneOf(entry('Take photos'), []));
});

test('next up skips what is over today', () => {
  const list = [entry('Early', { time: '09:00' }), entry('Late', { time: '20:00 to 22:00' }), entry('Tomorrow', { from: '2026-12-28', to: '2026-12-28' })];
  const next = (time: string) => nextUp(list, '2026-12-27', '2026-12-27', time)?.title;
  assert.deepEqual([next('08:00'), next('12:00'), next('21:00')], ['Early', 'Late', 'Tomorrow']);
});
