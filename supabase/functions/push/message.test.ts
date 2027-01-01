import assert from 'node:assert/strict';
import { test } from 'node:test';
import { messageFor, told, wants, type Phone } from './message.ts';

const phone: Phone = { token: 'ExponentPushToken[x]', off: [], quiet_until: null, show: true };
const nudge = (body: string, tag = 'many:done:1') => ({ title: 'Sam got something done', body, url: '/home', tag });

test('several of the same are one message, and others stand alone', () => {
  assert.equal(told([nudge('Bins'), nudge('Dishes'), nudge('Bins')]).body, 'Bins, Dishes');
  assert.equal(told(['a', 'b', 'c', 'd', 'e', 'f'].map((b) => nudge(b))).body, 'a, b, c, d and 2 more');
  assert.equal(told([nudge('Chess', 'match:1'), nudge('Chess older', 'match:1')]).body, 'Chess');
});
test('a phone only gets what it wants to hear, when it wants to', () => {
  const now = Date.parse('2026-05-04T10:00:00Z');
  assert.ok(wants(phone, 'games', now));
  assert.ok(!wants({ ...phone, off: ['games'] }, 'games', now));
  assert.ok(!wants({ ...phone, quiet_until: '2026-05-04T23:00:00Z' }, 'us', now));
  assert.ok(wants({ ...phone, quiet_until: '2026-05-04T09:00:00Z' }, 'us', now));
});
test('a locked screen says nothing if that is how they like it', () => {
  const sent = messageFor({ ...phone, show: false }, [nudge('Secret')]);
  assert.ok(!JSON.stringify([sent.title, sent.body]).includes('Secret') && !sent.title.includes('Sam'));
});
