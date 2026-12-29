import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Slot } from './plan.ts';
import { ahead, bend, beside, cut, degreesOf, fold, freeSpot, low, nextOf, ringOf, sizes, timeAt, wideRingOf, wideRings, type Dot } from './rings.ts';

const slot = (id: string, from: number, more: Partial<Slot> = {}): Slot => ({ id, title: id, kind: 'event', from, to: from + 30, done: false, ...more });

test('everything belongs to a part of life', () => {
  assert.equal(ringOf({ kind: 'event', person: 'a' }, 'a', true), 'me');
  assert.equal(ringOf({ kind: 'event', person: null }, 'a', true), 'us');
  assert.equal(ringOf({ kind: 'event', person: null }, 'a', false), 'household');
  assert.equal(ringOf({ kind: 'routine', person: 'a' }, 'a', true), 'me');
  assert.equal(ringOf({ kind: 'routine', person: 'b' }, 'a', true), 'household');
  assert.equal(ringOf({ kind: 'task', person: 'a' }, 'a', true), 'household');
  assert.equal(ringOf({ kind: 'todo', person: 'a' }, 'a', true), 'business');
});

test('only the next twelve hours are on Home', () => {
  const day = [slot('over', 480), slot('busy', 590, { to: 640 }), slot('done', 700, { done: true }), slot('lunch', 750), slot('film', 1330)];
  const morning = ahead(day, [slot('early', 400)], 600);
  assert.deepEqual(morning.dots.map((d) => [d.slot.id, d.away]), [['busy', 0], ['lunch', 150]]);
  assert.deepEqual([morning.laterDay, ...morning.later.map((s) => s.id)], [0, 'film']);
  const evening = ahead(day, [slot('early', 400), slot('noon', 720)], 1200);
  assert.deepEqual(evening.dots.map((d) => [d.slot.id, d.day, d.away]), [['film', 0, 130], ['early', 1, 640]]);
  // Nothing of today is left out any more, so what doesn't fit is of tomorrow.
  assert.deepEqual([evening.laterDay, ...evening.later.map((s) => s.id)], [1, 'noon']);
});

test('what lights up is still to come, or is going on if nothing else is', () => {
  const dots = [0, 0, 25, 90].map((away) => ({ away }) as Dot);
  assert.equal(nextOf(dots), dots[2]);
  assert.equal(nextOf(dots.slice(0, 1)), dots[0]);
  assert.equal(nextOf([]), undefined);
});

test('a touch on an empty time is on the quarter, and still to come', () => {
  assert.deepEqual(timeAt(660, 238), { day: 0, minute: 15 * 60 });
  // Right after now there is no quarter that is over already.
  assert.deepEqual(timeAt(664, 0), { day: 0, minute: 675 });
  assert.deepEqual(timeAt(1200, 11 * 60), { day: 1, minute: 7 * 60 });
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
  assert.deepEqual(fold('Take the bins out', 72, 6, 2), ['Take the', 'bins out']);
  assert.deepEqual(fold('Take the bins out', 72, 6, 1), ['Take the bi…']);
  assert.deepEqual(fold('Dinner', 72, 6, 2), ['Dinner']);
  assert.deepEqual(fold('Breakfast', 18, 6, 2), []);
});

test('the badge goes where nothing is', () => {
  assert.equal(freeSpot([], 40), 0);
  assert.equal(freeSpot([{ from: 350, to: 372 }], 40), 180);
});

test('the rings fit on a small phone, with a middle left for the time', () => {
  for (const size of [290, 340, 400]) for (const count of [1, 2, 3, 4]) {
    const { bands, radii, inner } = sizes(Array(count).fill(true), size);
    assert.equal(radii.length, count);
    assert.ok(bands.every((b) => b > 20) && inner >= size * 0.117);
    assert.ok(radii.at(-1)! + bands.at(-1)! / 2 <= size / 2 - 16);
  }
});

test('a ring with nothing on it leaves its room to the others', () => {
  const [all, some] = [sizes([true, true, true, true], 400), sizes([false, true, true, false], 400)];
  assert.ok(some.bands[1] > all.bands[1] * 1.4 && some.bands[0] < 12);
  // None lies over another.
  for (let i = 1; i < 4; i++) assert.ok(some.radii[i] - some.bands[i] / 2 > some.radii[i - 1] + some.bands[i - 1] / 2);
  assert.ok(sizes([false, false, false, false], 400).bands.every((b) => b > 15));
});

test('things at the same time move apart, and none past the end', () => {
  assert.deepEqual(beside([0.1, 0.1, 0.5], 0.1).map((n) => Math.round(n * 10)), [1, 2, 5]);
  assert.ok(beside([0.98, 0.99, 1], 0.1).every((n) => n <= 1));
});

test('on the wide rings a to-do that is only yours lies with you, and the rest with the household', () => {
  assert.equal(wideRingOf({ kind: 'task', person: 'a' }, 'a', true), 'me');
  assert.equal(wideRingOf({ kind: 'task', person: 'b' }, 'a', true), 'household');
  assert.equal(wideRingOf({ kind: 'task', person: null }, 'a', true), 'household');
  assert.equal(wideRingOf({ kind: 'event', person: null }, 'a', true), 'us');
  assert.equal(wideRingOf({ kind: 'todo', person: 'a' }, 'a', true), 'business');
  assert.deepEqual(wideRings(false), ['me', 'household']);
});
