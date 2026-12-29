import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comb, orbit, rows, longCell, pointOf } from './orbit.ts';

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

test('the honeycomb and its clock fit without scrolling, and no cell covers another', () => {
  for (const [width, room] of [[404, 600], [374, 590], [344, 560]]) for (let count = 1; count <= 13; count++) {
    const { size, cells, height } = comb(count, width, room);
    assert.equal(cells.length, count);
    assert.ok(size >= 230 && height <= room, `${count} at ${width}: ${size}, ${height}`);
    for (const c of cells) assert.ok(c.x >= -0.5 && c.x + c.width <= width + 0.5 && c.y >= size, `${count} at ${width}: outside`);
    cells.forEach((a, i) => cells.slice(i + 1).forEach((b) => {
      const [dx, dy] = [Math.abs(a.x - b.x), Math.abs(a.y - b.y)];
      assert.ok(dx >= a.width || dy >= a.height * 0.75, `${count} at ${width}: over each other`);
    }));
  }
});

test('rows of cells stay on the page, and lie in each other', () => {
  for (const width of [328, 361, 404]) for (let count = 1; count <= 13; count++) {
    const { cells, height } = rows(count, width);
    assert.equal(cells.length, count);
    for (const [i, c] of cells.entries()) {
      assert.ok(c.x >= -0.5 && c.x + c.width <= width + 0.5 && c.y + c.height <= height + 0.5, `${count} on ${width}: on the page`);
      const [x, y] = middle(c);
      for (const o of cells.slice(i + 1)) { const [a, b] = middle(o); assert.ok(Math.hypot(x - a, y - b) >= c.width * 0.98, `${count} on ${width}: apart`); }
    }
  }
});

test('a cell as large as a page keeps its points short enough for what is in it', () => {
  assert.equal(pointOf(350, 480), 64);
  assert.ok(pointOf(380, 690) > 80 && pointOf(380, 690) < 95);
  assert.equal(longCell(300, 500, 80, 80).split('Q').length - 1, 6);
  assert.equal(longCell(300, 500, 80, 0).split('Q').length - 1, 5);
});
