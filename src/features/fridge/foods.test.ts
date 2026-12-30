import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pictureFor } from './foods.ts';

test('what someone types gets a drawing', () => {
  const said: [string, string][] = [['Bananas', 'bananas'], ['banana', 'bananas'], ['Semi-skimmed milk', 'milk'], ['Cheddar', 'cheese'], ['Tomato ketchup', 'sauce'], ['cherry tomatoes', 'tomatoes'], ['Chicken thighs', 'chicken'], ['Vanilla ice cream', 'icecream'], ['Eggs', 'eggs'], ['Potato', 'potatoes'], ['oven chips', 'chips'], ['Tortilla wraps', 'wraps'], ['Naan bread', 'naan'], ['Burger buns', 'buns'], ['sausage rolls', 'buns'], ['Black pepper', 'pepperpot'], ['Salt', 'saltpot'], ['Red peppers', 'peppers'], ['Garlic powder', 'spice'], ['Something odd', 'box'], ['Pineapple', 'box']];
  for (const [name, picture] of said) assert.equal(pictureFor(name), picture, name);
});
