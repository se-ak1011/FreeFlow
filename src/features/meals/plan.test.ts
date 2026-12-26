import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Meal, ShoppingList } from '../../lib/types.ts';
import { ingredientsFrom, known, mealsOn, needed, withMeal } from './plan.ts';

const meal = (id: string, day: string, title: string, more: Partial<Meal> = {}): Meal => ({ id, day, title, meal: 'dinner', ingredients: [], notes: '', easy: false, shopped: false, cook_id: null, ...more });

test('ingredients can be typed in any way', () => {
  assert.deepEqual(ingredientsFrom('- 500 g pasta\n• Onions, garlic,  Tomato  sauce\n\nonions\n1,5 l milk'), ['500 g pasta', 'Onions', 'garlic', 'Tomato sauce', '1,5 l milk']);
});

test('the shopping holds each thing once, and not what is done', () => {
  const meals = [meal('b', '2026-05-12', 'Soup', { ingredients: ['onions', 'Leeks'] }), meal('a', '2026-05-11', 'Pasta', { ingredients: ['Onions', 'Pasta'] }),
    meal('c', '2026-05-12', 'Toast', { ingredients: ['Bread'], shopped: true }), meal('d', '2026-05-09', 'Rice', { ingredients: ['Rice'] }), meal('e', '2026-05-20', 'Pie', { ingredients: ['Flour'] })];
  const lists = [{ id: 'l', name: 'Food', shopping_items: [{ name: 'pasta ', purchased_at: null }, { name: 'Leeks', purchased_at: 'x' }] }] as unknown as ShoppingList[];
  const got = needed(meals, lists, '2026-05-10', '2026-05-17');
  assert.deepEqual(got.items, [{ name: 'Onions', for: ['Pasta', 'Soup'], listed: false }, { name: 'Pasta', for: ['Pasta'], listed: true }, { name: 'Leeks', for: ['Soup'], listed: false }]);
  assert.deepEqual(got.meals.map((m) => m.id), ['a', 'b']);
});

test('what you had before comes back as it was the last time', () => {
  const meals = [meal('1', '2026-05-01', 'Pasta', { ingredients: ['old'] }), meal('2', '2026-05-08', 'pasta', { ingredients: ['new'] }), meal('3', '2026-05-09', 'Eggs', { easy: true }), meal('4', '2026-05-09', 'Porridge', { meal: 'breakfast' })];
  assert.deepEqual(known(meals, 'dinner').map((m) => m.id), ['2', '3']);
  assert.deepEqual(known(meals, 'dinner', true).map((m) => m.id), ['3', '2']);
});

test('a day has its meals in order, and the routine says what is for dinner', () => {
  const meals = [meal('1', '2026-05-10', 'Curry'), meal('2', '2026-05-10', 'Porridge', { meal: 'breakfast' }), meal('3', '2026-05-10', 'Nuggets')];
  assert.deepEqual(mealsOn(meals, '2026-05-10').map((m) => m.id), ['2', '1', '3']);
  assert.equal(withMeal('Dinner', meals, '2026-05-10'), 'Dinner: Curry and Nuggets');
  assert.equal(withMeal('Dinner', meals, '2026-05-11'), 'Dinner');
  assert.equal(withMeal('Brush teeth', meals, '2026-05-10'), 'Brush teeth');
});
