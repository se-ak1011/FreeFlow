import assert from 'node:assert/strict';
import { test } from 'node:test';
import { back, doing, message, read, start, type Scene } from './scene.ts';

const colouring = { ...start, page: 'colouring' as const, open: 'fish', colours: { fish: { 0: '#AABBCC' }, cat: { 1: '#112233' } } };

test('a message says where a child is, with only the open drawing', () => {
  assert.deepEqual(read(JSON.parse(JSON.stringify(message('c', colouring)))), { child: 'c', scene: { ...colouring, colours: { fish: { 0: '#AABBCC' } } } });
  assert.deepEqual(read(message('c', { ...colouring, page: 'home' }))?.scene?.colours, {});
  assert.deepEqual(read(message('c', null)), { child: 'c', scene: null });
});

test('nonsense is left out', () => {
  for (const bad of [null, 'x', [], {}, { child: 1 }]) assert.equal(read(bad), null);
  assert.equal(read({ child: 'c', scene: { page: 'secrets' } })?.scene, null);
  assert.deepEqual(read({ child: 'c', scene: { page: 'games', side: 5, open: {}, colours: { a: { 0: 'url(x)', x: '#AABBCC', 1: '#aabbcc' } } } })?.scene, { page: 'games', side: 'today', open: null, colours: { a: { 1: '#aabbcc' } } });
});

test('back goes one step at a time', () => {
  const steps: Scene[] = [{ ...start, page: 'learn', open: 'motorbikes/tourer/compare' }];
  while (steps.at(-1)!.page !== 'home') steps.push(back(steps.at(-1)!));
  assert.deepEqual(steps.slice(1).map((s) => `${s.page} ${s.open}`), ['learn motorbikes', 'learn null', 'home null']);
  assert.equal(back({ ...start, page: 'spanish', open: 'colores/busca' }).open, null);
});

test('says what they do', () => {
  assert.equal(doing({ ...start, page: 'wants', side: 'wishes' }), 'is looking at wishes');
});
