import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apart, inWords, placeKey, wayMinutes } from './way.ts';

test('the distance between two places', () => {
  const [london, oxford] = [{ latitude: 51.5074, longitude: -0.1278 }, { latitude: 51.752, longitude: -1.2577 }];
  assert.ok(Math.abs(apart(london, oxford) - 83) < 2);
  assert.equal(apart(london, london), 0);
});

test('close by is a walk, further away a drive, and never shorter for being further', () => {
  assert.equal(wayMinutes(0), 5);
  assert.equal(wayMinutes(0.8), 15);
  assert.equal(wayMinutes(3), 20);
  assert.equal(wayMinutes(10), 30);
  assert.equal(wayMinutes(83), 105);
  let last = 0;
  for (let km = 1; km < 300; km += 0.5) { const now = wayMinutes(km)!; assert.ok(now >= last, String(km)); last = now; }
  assert.equal(wayMinutes(5000), null, 'a town of the same name far away');
});

test('the same place typed in another way, and a time in words', () => {
  assert.equal(placeKey(' 1 High St,\nOxford '), placeKey('1 high st  oxford'));
  assert.deepEqual([5, 60, 95].map(inWords), ['5 min', '1 h', '1 h 35 min']);
});
