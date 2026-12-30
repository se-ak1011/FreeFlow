import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tabs } from '../../components/tabs.ts';
import { inSight, stops } from './stops.ts';

test('the walk only goes where someone has something', () => {
  const all = stops({ tabs, place: 'home', start: 'lines', partner: 'Ben', flow: true });
  const fork = all.findIndex((s) => s.fork);
  assert.ok(fork > 0 && fork <= 9);
  assert.match(all.find((s) => s.spot === 'business')!.text, /Tax pot/);
  assert.ok(all.slice(0, fork + 1).every((s) => s.path === '/home'));
  assert.deepEqual(all.slice(fork + 1).map((s) => s.path), tabs.filter((t) => t.area !== 'home').map((t) => `/${t.area}`));
  assert.match(all[1].text, /Ben’s/);
  const few = stops({ tabs: tabs.filter((t) => ['home', 'me'].includes(t.area)), place: 'menu', start: 'cards', flow: false });
  assert.equal(few.at(-1)!.path, '/me');
  assert.ok(!few.some((s) => s.spot === 'flow' || s.spot === 'business' || /undefined/.test(s.text)));
});

test('only what is on the screen is pointed at', () => {
  const screen = { width: 390, height: 800 };
  assert.deepEqual(inSight({ x: 100, y: 100, width: 50, height: 50 }, screen), { x: 94, y: 94, width: 62, height: 62 });
  assert.equal(inSight({ x: 0, y: -400, width: 390, height: 300 }, screen), null);
  assert.equal(inSight({ x: 0, y: 500, width: 390, height: 900 }, screen)?.height, 302);
});

test('someone alone or with a housemate hears nothing about a partner', () => {
  const some = tabs.filter((t) => t.area !== 'us');
  for (const [kind, partner] of [['solo', undefined], ['housemates', 'Eli'], ['housemates', undefined]] as const) {
    const all = stops({ tabs: some, place: 'menu', start: 'spaces', flow: true, kind, partner });
    assert.ok(!all.some((s) => /partner|undefined|bridge/i.test(s.text) || s.spot === 'sticky'), kind);
    assert.equal(all.some((s) => /house bills/.test(s.text)), kind === 'housemates');
  }
});
