import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Slot } from './plan.ts';
import { ahead, nextOf, ringOf, timeAt, type Dot } from './rings.ts';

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
