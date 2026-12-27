import assert from 'node:assert/strict';
import { test } from 'node:test';
import { minute } from './clock.ts';
import { angleAt, dragged, hands, lookOf, minutesAt, onHand, shareOf, slice, turned } from './dial.ts';

test('a finger on the dial gives minutes', () => {
  assert.equal(minutesAt(100, 2, 200, 5), 60);
  assert.equal(minutesAt(198, 100, 200, 5), 15);
  assert.equal(minutesAt(100, 198, 200, 1), 30);
  assert.equal(minutesAt(2, 104, 200, 5), 45);
});
test('dragging past twelve doesn’t jump', () => {
  assert.equal(dragged(58, 2), 60);
  assert.equal(dragged(3, 57), 1);
  assert.equal(dragged(20, 40), 40);
});
test('an hour goes round once', () => {
  assert.equal(shareOf(15 * minute, 25 * minute), 0.25);
  assert.equal(shareOf(120 * minute, 120 * minute), 1);
  assert.equal(shareOf(-5, minute), 0);
});
test('a slice is drawn for every share', () => {
  assert.equal(slice(0, 50, 40), '');
  assert.match(slice(0.25, 50, 40), /A40 40 0 0 1 90\.00 50\.00Z/);
  assert.match(slice(0.75, 50, 40), /A40 40 0 1 1 10\.00 50\.00Z/);
  assert.doesNotMatch(slice(1, 50, 40), /NaN/);
});
test('hands and looks', () => {
  assert.deepEqual(hands(new Date(2026, 2, 1, 15, 30, 0).getTime()), { hour: 105, minute: 180 });
  assert.equal(lookOf('sand'), 'sand'); assert.equal(lookOf(undefined), 'analog');
});
test('a hand is pulled the short way round', () => {
  assert.equal(angleAt(198, 100, 200), 90);
  assert.equal(turned(350, 20), 30);
  assert.equal(turned(20, 350), -30);
});
test('only a finger on the hand moves it', () => {
  assert.equal(onHand(180, 100, 200, 90), true);
  assert.equal(onHand(100, 20, 200, 90), false);
  assert.equal(onHand(105, 100, 200, 90), false);
});
