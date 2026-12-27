import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FridgeItem, FridgeReading, Meal } from '../../lib/types.ts';
import { changesFrom, inWords, missing, usualMeals } from './fridge.ts';

const item = (id: string, name: string, level: number, changed_at = '2026-03-10T12:00:00Z'): FridgeItem => ({ id, name, level, picture: 'box', place: 'shelf', changed_at });
const nothing: FridgeReading = { seen: [], gone: [], missing: [], note: null };
const saw = (name: string, level: number, ref: string | null = null) => ({ ref, name, level, picture: 'cheese' as const, place: 'shelf' as const });
const now = '2026-03-12';

test('what was there gets a new level, and the rest stays as it was', () => {
  const items = [item('a', 'Cheese', 100), item('b', 'Bananas', 80), item('c', 'Milk', 50)];
  const c = changesFrom({ ...nothing, seen: [saw('Cheddar', 48.4, 'F1')], gone: ['F2'] }, items, now);
  assert.deepEqual(c, { added: [], changed: [{ id: 'a', level: 48 }, { id: 'b', level: 0 }], dropped: [] });
});
test('the same name is the same thing, and what is seen is never gone', () => {
  const c = changesFrom({ ...nothing, seen: [saw(' cheese ', 0)], gone: ['F1', 'F9'] }, [item('a', 'Cheese', 100)], now);
  assert.deepEqual(c.changed, [{ id: 'a', level: 5 }]);
});
test('what the meals need gets an outline, once', () => {
  const m = { name: 'Eggs', picture: 'eggs' as const, place: 'door' as const };
  const c = changesFrom({ ...nothing, seen: [saw('Ham', 60)], missing: [m, m, { ...m, name: 'ham' }] }, [], now);
  assert.deepEqual(c.added.map((a) => [a.name, a.level]), [['Ham', 60], ['Eggs', 0]]);
  assert.equal(inWords({ ...nothing, seen: [saw('Ham', 60)] }, c), 'Flow saw 1 thing. 1 is missing for your meals.');
});
test('an outline nobody filled for weeks goes', () => {
  const c = changesFrom(nothing, [item('a', 'Old', 0, '2026-02-01T12:00:00Z'), item('b', 'New', 0), item('c', 'Full', 90, '2026-01-01T12:00:00Z')], now);
  assert.deepEqual(c.dropped, ['a']);
});
test('missing is what is gone or nearly gone', () => {
  const lists = [{ id: 'l', name: 'Shopping', shopping_items: [{ id: 'i', list_id: 'l', name: 'milk', quantity: '', purchased_at: null }] }];
  assert.deepEqual(missing([item('a', 'Ham', 60), item('b', 'Milk', 20), item('c', 'Eggs', 0)], lists).map((m) => [m.item.name, m.listed]), [['Eggs', false], ['Milk', true]]);
});
test('planned meals come before the ones they had', () => {
  const meal = (title: string, day: string, ingredients = ['x']) => ({ title, day, ingredients }) as unknown as Meal;
  assert.deepEqual(usualMeals([meal('Soup', '2026-03-01'), meal('Toast', '2026-03-05', []), meal('Pasta', '2026-03-13'), meal('Soup', '2026-03-14')], now), ['Pasta (planned for 2026-03-13): x', 'Soup (planned for 2026-03-14): x']);
});
