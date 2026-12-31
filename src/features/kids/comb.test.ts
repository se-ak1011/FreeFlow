import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comb, longRows } from './comb.ts';

test('every cell has its own place, inside the room, next to the others', () => {
  for (let count = 1; count <= 12; count++) for (const [width, height] of [[358, 500], [1048, 620], [700, 900]]) {
    const { size, cells, width: wide } = comb(count, width, height, { least: 100, most: 260 });
    assert.equal(cells.length, count);
    assert.ok(wide <= width + 0.01 && size >= 100 && size <= 260, `${count} ${width} ${size}`);
    cells.forEach((a, i) => {
      assert.ok(a.x > -0.01 && a.x + size <= wide + 0.01);
      for (const b of cells.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > size, `${count}: ${size}`);
    });
  }
});
test('four go in one row on a tablet, and in a diamond on a phone', () => {
  assert.equal(new Set(comb(4, 1048, 330).cells.map((c) => c.y)).size, 1);
  assert.equal(new Set(comb(4, 358, 440, { least: 150 }).cells.map((c) => c.y)).size, 3);
});
test('a long list', () => {
  assert.deepEqual(longRows(24, 5), [5, 4, 5, 4, 5, 1]);
  const { cells, size } = comb(24, 1048, 0, { least: 260, most: 210, rows: longRows(24, 5) });
  assert.equal(cells.length, 24);
  cells.forEach((a, i) => { assert.ok(a.x > -0.01 && a.x + size <= 1048.01); for (const b of cells.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > size); });
});
