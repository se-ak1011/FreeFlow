import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deep, goal, newTable, onward, swift } from './bat.ts';

test('bat and ball: it bounces, counts, and stops at seven', () => {
  let t = { ...newTable(), wait: 0 };
  for (let i = 0; i < 60 && !t.hits; i++) t = onward({ ...t, bats: [t.x, t.bats[1]] }, 1 / 30, 0);
  assert.ok(t.hits === 1 && t.vy < 0);
  // Nobody at the top: a point for the bottom, and the ball goes to who missed it.
  t = { ...t, bats: [0.5, 0.125], x: 0.8, vx: 0.01 };
  for (let i = 0; i < 90 && !t.points[0]; i++) t = onward(t, 1 / 30, 0);
  assert.deepEqual([t.points, t.y, t.vy < 0], [[1, 0], deep / 2, true]);
  const over = onward({ ...t, points: [goal, 2], wait: 0 }, 1, 0);
  assert.equal(over.y, t.y);
});
test('the quicker phone gets more of them', () => {
  const lost = (speed: number) => {
    let t = newTable(1), n = 0;
    for (let i = 0; i < 60 * 240; i++) { t = onward({ ...t, bats: [Math.min(0.87, Math.max(0.13, t.x + Math.sin(i / 7) * 0.11)), t.bats[1]] }, 1 / 60, speed); n += t.points[0]; t = { ...t, points: [0, 0] }; assert.ok(t.x > 0 && t.x < 1); }
    return n;
  };
  const [a, b, c] = [lost(swift.gentle), lost(swift.medium), lost(swift.tricky)];
  assert.ok(a > b && b > c && c > 0, `${a} ${b} ${c}`);
});
