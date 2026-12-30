import assert from 'node:assert/strict';
import { test } from 'node:test';
import { timeFor, usualAfter } from './after.ts';

const next = (title: string) => usualAfter(title).map((n) => `${n.title}: ${n.when}`);

test('wet clothes can’t wait, ironing can', () => {
  assert.equal(timeFor('hang the clothes')?.when, 'now');
  assert.equal(timeFor('Ironing')?.when, 'tomorrow');
  assert.equal(timeFor('Fold the towels')?.when, 'tomorrow');
  assert.equal(timeFor('Leftovers in the fridge')?.when, 'now');
  assert.equal(timeFor('Call the bank'), undefined);
  assert.equal(timeFor('Change the hanger'), undefined);
});
test('what usually follows', () => {
  assert.deepEqual(next('Laundry'), ['Hang up the clothes: now', 'Ironing: tomorrow']);
  assert.deepEqual(next('Put the washing on'), ['Hang up the clothes: now', 'Ironing: tomorrow']);
  assert.deepEqual(next('Hang up the clothes'), ['Fold the clothes: tomorrow', 'Ironing: tomorrow']);
  assert.deepEqual(next('Dinner'), ['Washing up: hour', 'Put the leftovers in the fridge: now']);
  assert.deepEqual(next('Turn on the dishwasher'), ['Empty the dishwasher: today']);
  for (const none of ['Empty the dishwasher', 'Washing up', 'Brush teeth', 'Call the vet']) assert.deepEqual(next(none), []);
});
