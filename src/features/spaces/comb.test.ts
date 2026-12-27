import assert from 'node:assert/strict';
import test from 'node:test';
import { comb, combRows } from './comb.ts';
import { spaceOf, spaceOfSlot } from './of.ts';

test('any number of cells fits in the comb', () => {
  assert.deepEqual([5, 7, 8, 10].map((n) => combRows(n).rows), [[3, 2], [2, 3, 2], [3, 2, 3], [3, 2, 3, 2]]);
  for (let n = 0; n <= 14; n++) {
    for (const width of [280, 358, 460]) {
      const { cells, height } = comb(n, width);
      assert.equal(cells.length, n);
      for (const [i, c] of cells.entries()) {
        assert.ok(c.x >= -0.01 && c.x + c.width <= width + 0.01 && c.y + c.height <= height + 0.01, `${n} in ${width}`);
        // Neighbours in a row don't touch, and rows lie in each other's hollows.
        for (const d of cells.slice(0, i)) if (Math.abs(d.y - c.y) < 1) assert.ok(Math.abs(d.x - c.x) >= c.width); else if (Math.abs(d.y - c.y) < c.height) assert.ok(Math.abs(d.x - c.x) > c.width * 0.45);
      }
    }
  }
});

test('everything has the colour of its space', () => {
  assert.equal(spaceOf({ source: { kind: 'event' } as never }), 'calendar');
  assert.equal(spaceOf({ source: { kind: 'event' } as never, business: true }), 'business');
  assert.equal(spaceOf({ source: { kind: 'money' } as never }), 'money');
  assert.equal(spaceOfSlot({ kind: 'routine' }), 'household');
  assert.equal(spaceOfSlot({ kind: 'routine', forKids: true }), 'kids');
  assert.equal(spaceOfSlot({ kind: 'work' }), 'business');
});
