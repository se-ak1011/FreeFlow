import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orbit } from './orbit.ts';

const middle = (c: { x: number; y: number; width: number; height: number }) => [c.x + c.width / 2, c.y + c.height / 2];

test('the clock and everything around it fit on phones without scrolling', () => {
  for (const [width, room] of [[404, 560], [382, 500], [352, 440]]) for (let count = 5; count <= 12; count++) {
    const { size, cells, height, clock } = orbit(count, width, room);
    const say = `${count} on ${width} by ${room}`;
    assert.equal(cells.length, count);
    assert.ok(height <= room, `${say}: ${height}`);
    assert.ok(size >= width * 0.78, `${say}: clock of ${size}`);
    for (const [i, c] of cells.entries()) {
      assert.ok(c.x >= -0.5 && c.x + c.width <= width + 0.5 && c.y >= -0.5 && c.y + c.height <= height + 0.5, `${say}: on the page`);
      const [x, y] = middle(c);
      assert.ok(Math.hypot(x - clock.x - size / 2, y - clock.y - size / 2) >= size / 2 + c.width / 2, `${say}: off the clock`);
      for (const o of cells.slice(i + 1)) { const [a, b] = middle(o); assert.ok(Math.hypot(x - a, y - b) >= c.width * 0.98, `${say}: apart`); }
    }
  }
});

test('with more room the clock is as wide as the page', () => {
  assert.equal(orbit(11, 404, 700).size, 404);
});
