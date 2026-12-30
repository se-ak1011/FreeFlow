import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FridgeItem } from '../../lib/types.ts';
import { missing } from './fridge.ts';

const item = (id: string, name: string, level: number, changed_at = '2026-03-10T12:00:00Z'): FridgeItem => ({ id, name, level, picture: 'box', place: 'shelf', changed_at, pack: null, staple: false });

test('missing is what is gone or nearly gone', () => {
  const lists = [{ id: 'l', name: 'Shopping', shopping_items: [{ id: 'i', list_id: 'l', name: 'milk', quantity: '', purchased_at: null }] }];
  assert.deepEqual(missing([item('a', 'Ham', 60), item('b', 'Milk', 20), item('c', 'Eggs', 0)], lists).map((m) => [m.item.name, m.listed]), [['Eggs', false], ['Milk', true]]);
});
