import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foods, pictureFor } from './foods.ts';

test('what someone types gets a drawing', () => {
  const said: [string, string][] = [['Bananas', 'bananas'], ['banana', 'bananas'], ['Semi-skimmed milk', 'milk'], ['Cheddar', 'cheese'], ['Tomato ketchup', 'sauce'], ['cherry tomatoes', 'tomatoes'], ['Chicken thighs', 'chicken'], ['Vanilla ice cream', 'icecream'], ['Eggs', 'eggs'], ['Potato', 'potatoes'], ['oven chips', 'chips'], ['Something odd', 'box'], ['Pineapple', 'box']];
  for (const [name, picture] of said) assert.equal(pictureFor(name), picture, name);
});
test('the server knows the same drawings', () => {
  const server = readFileSync(new URL('../../../supabase/functions/fridge/index.ts', import.meta.url), 'utf8');
  assert.deepEqual([...server.match(/const pictures = \[([^\]]+)\]/)![1].matchAll(/'(\w+)'/g)].map((m) => m[1]), Object.keys(foods));
});
