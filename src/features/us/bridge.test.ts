import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Bridge, BridgeSide } from '../../lib/types.ts';
import { bridgeStage, helplines, linesFor, supportWords } from './bridge.ts';

const side = (sent: boolean): BridgeSide => ({ happened: 'x', feelings: '', needs: '', sent_at: sent ? '2026-05-01' : null, say: null, help: null });
const bridge = (more: Partial<Bridge>): Bridge => ({ id: 'b', topic: 'Saturday', created_by: 'alice', created_at: '', opened_at: null, finished_at: null, result: null, bridge_sides: [], ...more });

test('each person writes first, and only whoever started it waits', () => {
  assert.equal(bridgeStage(bridge({}), 'alice'), 'write');
  assert.equal(bridgeStage(bridge({ bridge_sides: [side(false)] }), 'alice'), 'write');
  assert.equal(bridgeStage(bridge({ bridge_sides: [side(true)] }), 'alice'), 'stuck');
  assert.equal(bridgeStage(bridge({ opened_at: 'x', bridge_sides: [side(true)] }), 'alice'), 'waiting');
  assert.equal(bridgeStage(bridge({ opened_at: 'x' }), 'ben'), 'write');
  assert.equal(bridgeStage(bridge({ opened_at: 'x', bridge_sides: [side(true)] }), 'ben'), 'stuck');
});

test('a note for one person changes nothing about where the bridge stands', () => {
  const noted = { ...side(true), help: ['control' as const] };
  for (const me of ['alice', 'ben']) {
    assert.equal(bridgeStage(bridge({ opened_at: 'x', bridge_sides: [noted] }), me), bridgeStage(bridge({ opened_at: 'x', bridge_sides: [side(true)] }), me));
  }
});

test('support fits the danger, and there is always a line to call', () => {
  assert.equal(linesFor(['self_harm'])[0].name, 'Samaritans');
  assert.equal(linesFor(['sexual'])[0].name, 'Rape and Sexual Abuse Support Line');
  assert.ok(linesFor(['child']).some((l) => l.name === 'NSPCC'));
  assert.ok(linesFor(['violence']).some((l) => l.number === '0808 2000 247'));
  assert.ok(!linesFor(['violence', 'control', 'sexual', 'self_harm', 'child']).some((l) => l.name === 'Respect'));
  assert.equal(supportWords(['violence']).length, 2);
  for (const line of helplines) assert.match(line.number, /^(116 123|0800 1111|0[\d ]{11,14})$/);
});
