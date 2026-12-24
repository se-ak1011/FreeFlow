import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directionsTo } from './maps.ts';

test('an address becomes a link to the way there', () => {
  assert.equal(directionsTo(' 1 High St,\nOxford & co '), 'https://www.google.com/maps/dir/?api=1&destination=1%20High%20St%2C%20Oxford%20%26%20co');
});
