import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Slot } from './plan.ts';
import { ahead, bend, cut, degreesOf, freeSpot, low, ringOf, sizes } from './rings.ts';
import { nextOf, type Dot } from './rings.ts';

const slot = (id: string, from: number, more: Partial<Slot> = {}): Slot => ({ id, title: id, kind: 'event', from, to: from + 30, done: false, ...more });

test('everything has a ring', () => {
  assert.equal(ringOf({ kind: 'event', person: 'a' }, 'a', true), 'me');
  assert.equal(ringOf({ kind: 'event', person: null }, 'a', true), 'us');
  assert.equal(ringOf({ kind: 'event', person: null }, 'a', false), 'household');
  assert.equal(ringOf({ kind: 'routine', person: 'a' }, 'a', true), 'me');
  assert.equal(ringOf({ kind: 'routine', person: 'b' }, 'a', true), 'household');
  assert.equal(ringOf({ kind: 'task', person: 'a' }, 'a', true), 'household');
  assert.equal(ringOf({ kind: 'todo', person: 'a' }, 'a', true), 'business');
});

test('only the next twelve hours are on the clock', () => {
  const day = [slot('over', 480), slot('busy', 590, { to: 640 }), slot('done', 700, { done: true }), slot('lunch', 750), slot('film', 1330)];
  const morning = ahead(day, [slot('early', 400)], 600);
  assert.deepEqual(morning.dots.map((d) => [d.slot.id, d.away]), [['busy', 0], ['lunch', 150]]);
  assert.deepEqual([morning.laterDay, ...morning.later.map((s) => s.id)], [0, 'film']);
  const evening = ahead(day, [slot('early', 400), slot('noon', 720)], 1200);
  assert.deepEqual(evening.dots.map((d) => [d.slot.id, d.day, d.away]), [['film', 0, 130], ['early', 1, 640]]);
  // Nothing of today is left out any more, so what doesn't fit is of tomorrow.
  assert.deepEqual([evening.laterDay, ...evening.later.map((s) => s.id)], [1, 'noon']);
});

test('a time is where it is on a clock', () => {
  assert.equal(degreesOf(15 * 60), 90);
  assert.equal(degreesOf(23 * 60), 330);
  assert.equal(degreesOf(-60), 330);
});

test('words are never upside down, and end where the room ends', () => {
  assert.equal(low(170, 40), true);
  assert.equal(low(350, 40), false);
  assert.equal(low(80, 40), true);
  assert.match(bend(0, 90, 10, 50), /^M50\.00 40\.00A10\.00 10\.00 0 0 1 60\.00 50\.00$/);
  assert.match(bend(270, 90, 10, 50), / 0 0 0 /);
  assert.equal(cut('Physio', 60, 6), 'Physio');
  assert.equal(cut('Breakfast', 36, 6), 'Break…');
  assert.equal(cut('Breakfast', 18, 6), '');
});

test('the badge goes where nothing is', () => {
  assert.equal(freeSpot([], 40), 0);
  assert.equal(freeSpot([{ from: 350, to: 372 }], 40), 180);
});

test('the rings fit on a small phone, with a middle left for the time', () => {
  for (const size of [290, 340]) for (const count of [1, 2, 3, 4]) {
    const { band, radii, inner } = sizes(count, size);
    assert.equal(radii.length, count);
    assert.ok(band > 17 && inner >= size * 0.13);
    assert.ok(radii.at(-1)! + band / 2 <= size / 2 - 20);
  }
});

test('what lights up is still to come, or is going on if nothing else is', () => {
  const dots = [0, 0, 25, 90].map((away) => ({ away }) as Dot);
  assert.equal(nextOf(dots), dots[2]);
  assert.equal(nextOf(dots.slice(0, 1)), dots[0]);
  assert.equal(nextOf([]), undefined);
});
