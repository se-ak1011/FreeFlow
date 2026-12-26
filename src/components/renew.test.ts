import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renew } from './renew.ts';

test('cards that were merged stay on the page once', () => {
  assert.deepEqual(renew('me', [{ id: 'mood' }, { id: 'write', folded: true }, { id: 'journal' }, { id: 'reflections' }, { id: 'notes' }]),
    [{ id: 'mood' }, { id: 'journal', folded: true }, { id: 'energy' }]);
  assert.deepEqual(renew('money', [{ id: 'month' }, { id: 'bills', wide: true }, { id: 'subscriptions' }]).map((c) => c.id), ['month', 'where', 'targets', 'pots']);
  assert.deepEqual(renew('generations', [{ id: 'steps' }, { id: 'wishes' }, { id: 'children' }]).map((c) => c.id), ['targets', 'children']);
});

test('good to know made way for locked notes', () => {
  assert.deepEqual(renew('household', [{ id: 'tasks' }, { id: 'info', wide: true, tone: 'plum' }]), [{ id: 'tasks' }, { id: 'codes', wide: true }]);
});

test('the bridge took the place of the interpreter and guided conversations', () => {
  assert.deepEqual(renew('us', [{ id: 'checkin' }, { id: 'conversations', folded: true }, { id: 'interpreter' }]), [{ id: 'checkin' }, { id: 'bridge', folded: true }]);
});

test('pages without old cards are left as they are', () => {
  const cards = [{ id: 'tasks', tone: 'plum' as const }];
  assert.equal(renew('home', cards), cards);
  assert.equal(renew('us', cards), cards);
});
