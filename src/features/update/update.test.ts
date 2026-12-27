import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isNewer } from './update.ts';

test('only what was made later is an update', () => {
  const release = { made_at: '2026-05-10T10:00:00+00:00' };
  assert.equal(isNewer(release, '2026-05-10T10:04:00.000Z'), false, 'this is that build');
  assert.equal(isNewer(release, '2026-05-08T10:04:00.000Z'), true);
  assert.equal(isNewer(undefined, '2026-05-08T10:04:00.000Z'), false);
  assert.equal(isNewer(release, null), false, 'not a real build');
});
