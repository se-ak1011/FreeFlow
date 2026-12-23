import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrangeAll, move, rows } from './arrange.ts';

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

test('focus keeps the first three cards you can see open, and open undoes it', () => {
  const folded = (some: { id: string; folded?: boolean }[]) => some.filter((c) => c.folded).map((c) => c.id).join('');
  const five = [...cards, { id: 'e' }];
  const focus = arrangeAll(five, 'focus', (id) => id !== 'a');
  assert.equal(folded(focus), 'ae');
  assert.equal(folded(arrangeAll(focus, 'open', () => true)), '');
  assert.equal(ids(focus), 'abcde');
});

test('one column and two columns keep everything else about a card', () => {
  const some = [{ id: 'a', chart: 'jars' as const, folded: true }];
  assert.deepEqual(arrangeAll(some, 'single', () => true), [{ ...some[0], wide: true }]);
  assert.deepEqual(arrangeAll(some, 'pairs', () => true), [{ ...some[0], wide: false }]);
});
