import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Slot } from './plan.ts';
import { ahead, bend, beside, cut, degreesOf, fold, freeSpot, halfOf, lanesOf, letter, low, nextOf, ringOf, ringsFor, timeAt, wholeDay, type Dot } from './rings.ts';

const slot = (id: string, from: number, more: Partial<Slot> = {}): Slot => ({ id, title: id, kind: 'event', from, to: from + 30, done: false, ...more });

test('everything belongs to a part of life', () => {
  assert.equal(ringOf({ kind: 'event', person: 'a' }, 'a', true), 'me');
  assert.equal(ringOf({ kind: 'event', person: null }, 'a', true), 'us');
  assert.equal(ringOf({ kind: 'event', person: null }, 'a', false), 'household');
  assert.equal(ringOf({ kind: 'routine', person: 'a', own: true }, 'a', true), 'me');
  assert.equal(ringOf({ kind: 'routine', person: 'b' }, 'a', true), 'household');
  // Only what nobody else sees is on someone's own ring. What the other can see is the household's, whoever does it.
  assert.equal(ringOf({ kind: 'task', person: 'a', own: true }, 'a', true), 'me');
  assert.equal(ringOf({ kind: 'task', person: 'a' }, 'a', true), 'household');
  assert.equal(ringOf({ kind: 'task', person: 'b' }, 'a', true), 'household');
  assert.equal(ringOf({ kind: 'task', person: null }, 'a', true), 'household');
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
  assert.ok(letter('till') < letter('home'));
});

test('the badge goes where nothing is', () => {
  assert.equal(freeSpot([], 40), 0);
  assert.equal(freeSpot([{ from: 350, to: 372 }], 40), 180);
});

test('the rings fit on a small phone, with a middle left for the time', () => {
  for (const size of [290, 340, 400]) for (const mine of [ringsFor(true, false), ringsFor(false, false), ringsFor(true, true), ['me' as const], ['household' as const]]) {
    const { lanes, inner } = lanesOf(mine, size, 600);
    assert.equal(lanes.length, mine.length + (mine.includes('household') ? 1 : 0));
    assert.ok(lanes.every((l) => l.band > 11) && inner >= size * 0.117, `${size} ${mine}`);
    assert.ok(lanes.at(-1)!.r + lanes.at(-1)!.band / 2 <= size / 2 - 16);
    // None lies over another.
    lanes.slice(1).forEach((l, i) => assert.ok(l.r - lanes[i].r >= (l.band + lanes[i].band) / 2 - 0.001));
  }
});

test('things at the same time move apart, and none past the end', () => {
  assert.deepEqual(beside([0.1, 0.1, 0.5], 0.1).map((n) => Math.round(n * 10)), [1, 2, 5]);
  assert.ok(beside([0.98, 0.99, 1], 0.1).every((n) => n <= 1));
});

test('three rings, and one for the businesses only if someone wants it', () => {
  assert.deepEqual(ringsFor(true, false), ['me', 'us', 'household']);
  assert.deepEqual(ringsFor(true, true), ['me', 'us', 'household', 'business']);
  assert.deepEqual(ringsFor(false, false), ['me', 'household']);
});

test('all of today stays on the clock until the evening, ticked off or not', () => {
  const at = (id: string, from: number, more: Partial<Slot> = {}): Slot => ({ id, title: id, kind: 'routine', from, to: from + 30, done: false, ...more });
  const day = [at('breakfast', 480, { done: true }), at('dentist', 600, { kind: 'event' }), at('lunch', 690), at('dinner', 1080)];
  const noon = wholeDay(day, [at('early', 480)], 13 * 60 + 44);
  assert.deepEqual(noon.map((d) => [d.slot.id, d.past]), [['dinner', undefined], ['breakfast', 'done'], ['dentist', 'done'], ['lunch', 'open']]);
  // Lunch lies at its own time, just behind the hand.
  assert.equal((13 * 60 + 44 + noon[3].away) % 720, 690);
  const late = wholeDay(day, [at('early', 480)], 21 * 60);
  assert.deepEqual(late.map((d) => [d.slot.id, d.day, d.past]), [['lunch', 0, 'open'], ['dinner', 0, 'open'], ['early', 1, undefined]]);
});

test('the morning is a part of its own on the ring of the household', () => {
  const at = (from: number) => halfOf({ slot: { from } as Dot['slot'] });
  assert.deepEqual([at(8 * 60), at(11 * 60 + 59), at(12 * 60), at(18 * 60)], [0, 0, 1, 1]);
  assert.deepEqual(lanesOf(ringsFor(true, false), 400, 600).lanes.map((l) => l.key), ['me', 'us', 'morning', 'later']);
  // The half that it is now is the wider one.
  for (const [now, wide] of [[10 * 60, 'morning'], [17 * 60, 'later']] as const) assert.deepEqual([...lanesOf(['household'], 400, now).lanes].sort((a, b) => b.band - a.band).map((l) => l.lit), [true, false], wide);
});
