import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FridgeItem, Meal } from '../../lib/types.ts';
import { foods } from './foods.ts';
import { left, levelOf, low, matchFor, oneLess, questions, settle, takes } from './kitchen.ts';

const all = questions.flatMap((q) => q.foods);
const stock = (name: string, many = all.find((f) => f.name === name)!.pack ?? 100, changed_at = '2026-05-01T12:00:00Z'): FridgeItem => {
  const { picture, place, pack } = all.find((f) => f.name === name)!;
  return { id: name, name, picture, place, pack, staple: true, level: pack ? levelOf(many, pack) : many, changed_at };
};
const meal = (id: string, day: string, ingredients: string[], more: Partial<Meal> = {}): Meal => ({ id, day, meal: 'dinner', title: id, ingredients, notes: '', easy: false, shopped: false, used: false, cook_id: null, ...more });
const now = '2026-05-10';

test('counting down never skips or repeats a number', () => {
  for (let pack = 1; pack <= 50; pack++) {
    let level = 100;
    for (let many = pack; many > 0; many--) { assert.equal(left({ level, pack }), many); level = oneLess({ level, pack }); }
    assert.equal(level, 0);
  }
  assert.deepEqual([100, 50, 20, 0].map((level) => oneLess({ level, pack: null })), [50, 20, 0, 0]);
});
test('it is time to buy before the last one is gone, unless there is only one', () => {
  const at = (pack: number) => Array.from({ length: pack + 1 }, (_, n) => n).filter((n) => low({ level: levelOf(n, pack), pack })).at(-1);
  assert.deepEqual([1, 2, 4, 6, 12, 20].map(at), [0, 0, 1, 1, 2, 4]);
});
test('an ingredient is found however it is written', () => {
  const have = all.map((f) => stock(f.name));
  const said: [string, string | null][] = [['2 large eggs', 'Eggs'], ['1 egg', 'Eggs'], ['500 g spaghetti', 'Spaghetti'], ['Tomato sauce', 'Tomato sauce'], ['cherry tomatoes', 'Tomatoes'], ['2 tomatoes', 'Tomatoes'], ['grated cheddar', 'Cheese'], ['chicken breasts', 'Chicken'], ['tortilla wraps', null],
    ['4 tortillas', 'Tortillas'], ['burger buns', 'Burger buns'], ['buns', 'Burger buns'], ['Bread', 'Sandwich bread'], ['yogurt', 'Yoghurt'], ['semi-skimmed milk', 'Milk'], ['coconut', null], ['chicken stock', null], ['fusilli', 'Spaghetti'], ['naan bread', null], ['garlic', null], ['A pinch of salt', 'Salt'], ['Peppers', null], ['2 red peppers', null], ['black pepper', 'Pepper'], ['pepper', 'Pepper']];
  for (const [text, name] of said) assert.equal(matchFor(text, have)?.name ?? null, name, text);
});
test('a meal takes what it says, or one for each', () => {
  const have = ['Eggs', 'Spaghetti', 'Burger buns', 'Salt', 'Baked beans'].map((n) => stock(n));
  assert.deepEqual(takes(meal('m', now, ['3 eggs', '500 g spaghetti', 'Burger buns', 'Salt', 'Baked beans', 'Coconut']), have, 4), [{ item: 'Eggs', uses: 3 }, { item: 'Spaghetti', uses: 1 }, { item: 'Burger buns', uses: 4 }, { item: 'Baked beans', uses: 1 }]);
});
test('what was eaten comes off, and what this week needs goes on the list', () => {
  const items = [stock('Eggs', 4), stock('Spaghetti'), stock('Ketchup', 0)];
  const got = settle(items, [
    meal('old', '2026-05-01', ['Eggs']), meal('yesterday', '2026-05-09', ['2 eggs']), meal('done', '2026-05-09', ['2 eggs'], { used: true }),
    meal('today', now, ['1 egg', 'Spaghetti', 'Olive oil', 'Leeks', 'Peppers', 'Black pepper']), meal('soon', '2026-05-12', ['3 eggs', 'Ketchup']), meal('later', '2026-05-30', ['Flour']),
  ], 2, now);
  assert.deepEqual(got, { eaten: [{ meal: 'yesterday', takes: [{ item: 'Eggs', uses: 2 }] }], planned: [{ meal: 'today', buy: ['Leeks', 'Peppers'] }, { meal: 'soon', buy: ['Eggs', 'Ketchup'] }] });
});
test('what someone counted since then stays as they said', () => {
  const got = settle([stock('Eggs', 4, '2026-05-10T08:00:00Z')], [meal('yesterday', '2026-05-09', ['2 eggs'])], 2, now);
  assert.deepEqual(got.eaten, [{ meal: 'yesterday', takes: [] }]);
});
test('nothing happens by itself until someone has filled the kitchen', () => {
  assert.deepEqual(settle([{ ...stock('Eggs', 0), staple: false }], [meal('a', now, ['Eggs'])], 2, now), { eaten: [], planned: [] });
});
test('every question has a drawing, and no food is asked twice', () => {
  assert.ok(all.every((f) => f.picture in foods));
  assert.equal(new Set(all.map((f) => f.name)).size, all.length);
});
