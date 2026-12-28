import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freeFrom, isLoose, piecesOf } from './pieces.ts';
import type { Dot } from './rings.ts';

const dot = (id: string, from: number, to: number, now: number, day: 0 | 1 = 0) => ({ slot: { id, from, to }, day, away: Math.max(0, from + day * 1440 - now) }) as Dot;

test('a piece is as long as it takes, and what is going on starts now', () => {
  const [now, later, tomorrow] = piecesOf([dot('a', 590, 660, 600), dot('b', 700, 705, 600), dot('c', 420, 450, 600, 1)], 600);
  assert.deepEqual([now.from, now.to], [0, 60]);
  assert.ok(later.to - later.from >= 14, 'large enough to touch');
  assert.equal(tomorrow, undefined, 'more than twelve hours away');
  // In the evening the morning of tomorrow is on it.
  assert.deepEqual(piecesOf([dot('c', 420, 450, 1200, 1)], 1200).map((p) => [p.from, p.to]), [[660, 690]]);
});

test('things at the same time lie next to each other', () => {
  const pieces = piecesOf([dot('a', 660, 780, 600), dot('b', 700, 730, 600), dot('c', 740, 760, 600), dot('d', 800, 830, 600)], 600);
  assert.deepEqual(pieces.map((p) => [p.lane, p.lanes]), [[0, 2], [1, 2], [1, 2], [0, 1]]);
});

test('free time is between what has to be done at its time', () => {
  assert.deepEqual(freeFrom([{ from: 610, to: 640 }, { from: 720, to: 760 }], 600), { from: 640, to: 720, open: false });
  assert.deepEqual(freeFrom([], 600), { from: 600, to: 1260, open: true });
  assert.equal(freeFrom([{ from: 600, to: 1250 }], 600), null);
});

test('only a to-do without a time can go anywhere', () => {
  assert.equal(isLoose({ kind: 'todo' }), true);
  assert.equal(isLoose({ kind: 'task', moved: true }), false);
  assert.equal(isLoose({ kind: 'routine' }), false);
});
