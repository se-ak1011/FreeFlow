import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arch, areaRadius, shares, wedge } from './shapes.ts';

test('a slice runs clockwise from the top', () => {
  assert.equal(wedge(50, 40, 0, 0.25), 'M50 50 L50.00 10.00 A40 40 0 0 1 90.00 50.00 Z');
  assert.match(wedge(50, 40, 0, 0.75), /A40 40 0 1 1 10\.00 50\.00/);
});

test('a slice that is everything is a full circle', () => {
  assert.equal(wedge(50, 40, 0, 1), 'M50.00 10.00 A40 40 0 1 1 50.00 90.00 A40 40 0 1 1 50.00 10.00 Z');
});

test('an arch goes from left to right over the top', () => {
  assert.equal(arch(50, 40, 1), 'M10.00 50.00 A40 40 0 0 1 90.00 50.00');
  assert.equal(arch(50, 40, 0.5), 'M10.00 50.00 A40 40 0 0 1 50.00 10.00');
});

test('shares add up to one, and nothing stays nothing', () => {
  assert.deepEqual(shares([1, 0, 3]), [0.25, 0.25, 1]);
  assert.deepEqual(shares([0, 0]), [0, 0]);
});

test('area grows with the value', () => {
  assert.equal(areaRadius(4, 4, 60), 60);
  assert.equal(areaRadius(1, 4, 60), 30);
  assert.equal(areaRadius(0, 0, 60), 0);
});
