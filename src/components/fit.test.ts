import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitWords } from './fit.ts';

test('a title that fits stays as it is, and one that nearly fits shrinks a little', () => {
  assert.deepEqual(fitWords(['Tasks'], [50], 4, 80), { lines: ['Tasks'], scale: 1 });
  assert.deepEqual(fitWords(['Coming', 'up'], [66, 30], 4, 90), { lines: ['Coming up'], scale: 0.9 });
});

test('a longer title goes over two lines, shrinking a little if it would need three', () => {
  assert.deepEqual(fitWords(['Good', 'to', 'know'], [50, 16, 50], 4, 80), { lines: ['Good to', 'know'], scale: 1 });
  assert.deepEqual(fitWords(['Good', 'to', 'know'], [50, 16, 50], 4, 63), { lines: ['Good to', 'know'], scale: 0.9 });
});

test('a long word shrinks instead of breaking', () => {
  assert.deepEqual(fitWords(['Subscriptions'], [160], 4, 80), { lines: ['Subscriptions'], scale: 0.5 });
  assert.deepEqual(fitWords(['Our', 'subscriptions'], [40, 100], 4, 80), { lines: ['Our', 'subscriptions'], scale: 0.8 });
});

test('a title with many words keeps its size', () => {
  const { lines, scale } = fitWords(['One', 'two', 'three', 'four'], [60, 60, 60, 60], 4, 70);
  assert.equal(lines.length, 4);
  assert.equal(scale, 1);
});
