import assert from 'node:assert/strict';
import { test } from 'node:test';
import { percent, shopFar } from './shop.ts';

test('shopping counts what was bought on this trip', () => {
  const now = Date.parse('2026-12-27T16:00:00Z');
  const [open, bought, old] = [{ purchased_at: null }, { purchased_at: '2026-12-27T15:30:00Z' }, { purchased_at: '2026-12-20T15:30:00Z' }];
  assert.equal(shopFar([open, open, old], now), null);
  assert.deepEqual(shopFar([open, bought, bought, old], now), { done: 2, total: 3 });
  assert.deepEqual(shopFar([bought, old], now), { done: 1, total: 1 });
});

test('a circle is only full when everything is done', () => {
  assert.deepEqual([percent(0, 4), percent(2, 4), percent(1, 3), percent(299, 300), percent(1, 300), percent(4, 4)], [0, 50, 33, 99, 1, 100]);
});
