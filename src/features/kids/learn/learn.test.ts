import assert from 'node:assert/strict';
import { test } from 'node:test';
import { glyphs } from '../glyphs.ts';
import { bikeArt, bikeTypes } from './bike-art.ts';
import { bikes, compare, farthest, partAt, type Part } from './bikes.ts';
import { litPath, moonAt } from './moon.ts';
import { realThings } from './real.ts';
import { lessons } from './spanish.ts';
import { along, follow, letters, roads } from './trace.ts';

test('the moon on days that are known', () => {
  const at = (day: string) => moonAt(new Date(`${day}Z`));
  // Full on 3 March 2026, new on 12 August 2026 (an eclipse of the sun), half on 26 January 2026.
  assert.equal(at('2026-03-03T11:38').name.es, 'Luna llena');
  assert.equal(at('2026-08-12T17:37').name.es, 'Luna nueva');
  assert.ok(at('2026-08-12T17:37').lit < 0.01 && at('2026-03-03T11:38').lit > 0.98);
  const half = at('2026-01-26T04:47');
  assert.ok(half.growing && Math.abs(half.lit - 0.5) < 0.07);
  assert.equal(half.name.es, 'Cuarto creciente');
  assert.equal(at('2026-08-17T20:00').note.en, 'It gets bigger every night');
});
test('the lit side is on the right while it grows', () => {
  assert.match(litPath({ lit: 0.25, growing: true }), /^M50 2A48 48 0 0 1 50 98A24.00 48 0 0 0 50 2Z$/);
  assert.match(litPath({ lit: 0.75, growing: false }), /^M50 2A48 48 0 0 0 50 98A24.00 48 0 0 0 50 2Z$/);
});

test('every bike is complete, in both languages, and differs from every other', () => {
  for (const type of bikeTypes) {
    const { name, facts, traits, parts } = bikes[type];
    for (const words of [name, ...facts.map((f) => f.words), ...Object.values(traits)]) assert.ok(words.en && words.es);
    assert.ok(facts.length === 3 && Object.keys(parts).length >= 5 && bikeArt[type].length > 10);
    for (const [part, [x, y]] of Object.entries(parts)) { assert.ok(x > 0 && x < 400 && y > 0 && y < 240); assert.equal(partAt(type, x, y), part as Part); }
    for (const other of bikeTypes) if (other !== type) assert.ok(compare(type, other).different.length, `${type} ${other}`);
    assert.notEqual(farthest(type), type);
  }
  assert.deepEqual(compare('naked', 'naked').different, []);
  // Either wheel will do.
  assert.equal(partAt('offroad', 70, 190), 'wheel');
  assert.equal(partAt('naked', 318, 180), 'wheel');
});

test('following a line with a finger', () => {
  for (const { id, lines, field } of [...letters, ...roads]) for (const d of lines) {
    const points = along(d);
    assert.ok(points.every(([x, y]) => x >= 0 && y >= 0 && x <= field[0] && y <= field[1]), id);
    // A finger that goes along gets to the end, also a little beside it.
    let done = 0;
    for (let i = 3; i < points.length + 3; i += 3) { const [a, b] = [points[Math.max(0, i - 3)], points[Math.min(points.length - 1, i)]]; done = follow(points, done, [a[0] + 3, a[1] - 3], [b[0] + 3, b[1] - 3]); }
    assert.equal(done, points.length - 1, id);
    // Somewhere else nothing happens, and a tap on the end doesn't finish it.
    assert.equal(follow(points, 0, [-90, -90], [-90, -90]), 0);
    if (id !== 'o') assert.ok(follow(points, 0, points.at(-1)!, points.at(-1)!) < points.length - 1, id);
  }
  const o = along(letters[3].lines[0]);
  assert.ok(follow(o, 0, o[0], o[0]) < 8);
});

test('lessons have enough to choose from, and every picture exists', () => {
  for (const { cards, glyph } of lessons) {
    assert.ok(cards.length >= 6 && glyph in glyphs && new Set(cards.map((c) => c.es)).size === cards.length);
    for (const c of cards) assert.ok(c.fill || c.count || c.glyph! in glyphs);
  }
  for (const r of realThings) assert.ok(r.glyph in glyphs && r.words.es && r.more.es);
});
