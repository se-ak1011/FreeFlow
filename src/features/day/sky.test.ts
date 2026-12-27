import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast } from '../../theme.ts';
import { beside, along, moonAt, onArch, skyAt, starsAt } from './sky.ts';

test('white words are readable on the sky at any time', () => {
  for (let m = 0; m < 1440; m += 5) for (const c of Object.values(skyAt(m))) assert.ok(contrast(c, '#FFFFFF') >= 4.8, `${m} ${c} ${contrast(c, '#FFFFFF')}`);
});

test('the sun climbs until three and is the moon in the evening', () => {
  assert.equal(along(5 * 60), 0);
  assert.equal(along(15 * 60), 0.5);
  assert.ok(onArch(0.5)[1] < onArch(0.2)[1]);
  assert.deepEqual([moonAt(60), moonAt(600), moonAt(1300)], [true, false, true]);
  assert.deepEqual([starsAt(60), starsAt(720), starsAt(1300)], [1, 0, 1]);
});

test('things at the same time lie next to each other on the arch', () => {
  for (const places of [[0, 0, 0], [1, 1, 0.99], [0.5, 0.2, 0.51], Array.from({ length: 25 }, () => 0.7)]) {
    const spots = [...beside(places)].sort((a, b) => a - b);
    for (const [i, s] of spots.entries()) { assert.ok(s >= 0 && s <= 1); if (i) assert.ok(s - spots[i - 1] >= 1 / 24 - 1e-9); }
  }
  assert.deepEqual(beside([0.1, 0.9]), [0.1, 0.9]);
});
