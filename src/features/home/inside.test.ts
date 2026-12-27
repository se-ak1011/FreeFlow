import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changesTo, howFar, inOrder } from './inside.ts';

const step = (id: string, title: string, place: number, done = false) => ({ id, title, place, done_at: done ? '2026-01-01T10:00:00Z' : null });
const before = [step('a', 'Look at the paperwork', 0, true), step('b', 'Find both keys', 1)];

test('says how far a to-do is', () => {
  assert.equal(howFar(before), '1 of 2 done');
  assert.equal(howFar([]), null);
});

test('keeps the order in which they were written', () => {
  assert.deepEqual(inOrder([...before].reverse()).map((s) => s.id), ['a', 'b']);
});

test('works out what changed', () => {
  assert.deepEqual(changesTo(before, before), { removed: [], renamed: [], added: [] });
  assert.deepEqual(changesTo(before, [{ ...before[1], title: ' Find the 2 keys ' }, { title: 'Message the buyer', done_at: null }, { title: '  ', done_at: null }]),
    { removed: ['a'], renamed: [{ id: 'b', title: 'Find the 2 keys' }], added: [{ title: 'Message the buyer', place: 2 }] });
  assert.deepEqual(changesTo([], [{ title: 'One', done_at: null }, { title: 'Two', done_at: null }]).added, [{ title: 'One', place: 0 }, { title: 'Two', place: 1 }]);
});

test('emptying one takes it off', () => {
  assert.deepEqual(changesTo(before, [before[0], { ...before[1], title: '' }]).removed, ['b']);
});
