import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byHue, orbit } from './orbit.ts';

const middle = (c: { x: number; y: number; width: number; height: number }) => [c.x + c.width / 2, c.y + c.height / 2];

test('the wheel and everything around it fit on phones without scrolling', () => {
  for (const [width, room] of [[404, 560], [382, 500], [352, 440]]) for (let count = 4; count <= 11; count++) {
    const { size, cells, height, clock } = orbit(count, width, room);
    const say = `${count} on ${width} by ${room}`;
    assert.equal(cells.length, count);
    assert.ok(height <= room + 0.5, `${say}: ${height}`);
    assert.ok(size >= width * 0.62, `${say}: wheel of ${size}`);
    for (const [i, c] of cells.entries()) {
      assert.ok(c.x >= -0.5 && c.x + c.width <= width + 0.5 && c.y >= -0.5 && c.y + c.height <= height + 0.5, `${say}: on the page`);
      const [x, y] = middle(c);
      assert.ok(Math.hypot(x - clock.x - size / 2, y - clock.y - size / 2) >= size / 2 + c.width / 2, `${say}: off the wheel`);
      for (const o of cells.slice(i + 1)) { const [a, b] = middle(o); assert.ok(Math.hypot(x - a, y - b) >= c.width, `${say}: apart`); }
    }
  }
});

test('the cells go round clockwise from the top', () => {
  const { cells, clock, size } = orbit(9, 390, 600);
  const around = cells.map((c) => { const [x, y] = middle(c); return (Math.atan2(x - clock.x - size / 2, clock.y + size / 2 - y) * 180 / Math.PI + 360) % 360; });
  assert.ok(around[0] < 1 || around[0] > 359);
  assert.deepEqual(around.slice(1), around.slice(1).toSorted((a, b) => a - b));
});

test('colours go round like a wheel, from the first one on', () => {
  assert.deepEqual(byHue([268, 200, 168, 304, null, 54], (h) => h), [268, 304, 54, 168, 200, null]);
});
