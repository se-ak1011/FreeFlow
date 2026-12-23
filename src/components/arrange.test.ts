import assert from 'node:assert/strict';
import { test } from 'node:test';
import { move, rows } from './arrange.ts';

const cards = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
const ids = (some: { id: string }[]) => some.map((c) => c.id).join('');

test('cards move one place and stop at the ends', () => {
  assert.equal(ids(move(cards, 'b', 1, () => true)), 'acbd');
  assert.equal(ids(move(cards, 'b', -1, () => true)), 'bacd');
  assert.equal(ids(move(cards, 'a', -1, () => true)), 'abcd');
  assert.equal(ids(move(cards, 'd', 1, () => true)), 'abcd');
});

test('moving skips cards that are not shown, and keeps them', () => {
  assert.equal(ids(move(cards, 'a', 1, (id) => id !== 'b')), 'bcad');
  assert.equal(ids(move(cards, 'c', 1, (id) => id !== 'd')), 'abcd');
});

test('narrow cards share two columns between the wide ones', () => {
  assert.deepEqual(rows(['A', 'b', 'c', 'd', 'E', 'f'], (c) => c < 'a'),
    [{ wide: 'A' }, { left: ['b', 'd'], right: ['c'] }, { wide: 'E' }, { left: ['f'], right: [] }]);
});
