import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seeded, type Chance } from '../chance.ts';
import { suits, trust, type Choice } from './battle.ts';
import { creatures, learn, most, movesOf, newFriend } from './creatures.ts';
import { across, all, cave, down, find, map, patches, tileAt } from './fern.ts';
import { bracken, caveOpen, choose, free, gate, heard, hint, keeper, leaveBattle, look, newGame, route, shells, shellsOf, step, throughDoor, turnMirror, watcher, type Game } from './game.ts';
import { mirrorsOf, shine, solve } from './mirrors.ts';

test('the island is drawn neatly, with water all around', () => {
  assert.ok(map.every((r) => r.length === across));
  for (let i = 0; i < across * down; i++) if ('.,:"wS'.includes(tileAt(i))) for (const d of [1, -1, across, -across]) assert.ok(i + d > 0 && i + d < across * down);
  assert.deepEqual([shells.length, patches.length, all('C').length, all('l').length], [5, 8, 2, 2]);
});
test('every room of the cave has a way, and isn’t open yet', () => {
  for (const room of cave) { assert.equal(shine(room, []).open, false); assert.ok(solve(room)!.length >= 4); assert.equal(room.rows.join('').length, 48); }
});
test('kinds, learning and growing', () => {
  assert.deepEqual([suits('tide', 'ember'), suits('ember', 'tide'), suits(null, 'moss'), suits('moss', 'moss')], [1.5, 0.65, 1, 1]);
  const { friend, news } = learn(newFriend('bracken', 7), 50);
  assert.deepEqual([friend.level, friend.xp, news.length, friend.hp], [8, 7, 2, most(friend)]);
  assert.equal(movesOf({ species: 'soot', level: 4 }).length, 2);
});

/** Someone who plays sensibly, but isn't a champion. */
function play(chance: Chance, train: number) {
  let g: Game = { ...newGame(), place: 'walk' };
  let steps = 0, lost = 0, fights = 0, tries = 0;
  const battle = () => {
    fights++;
    if (g.battle!.with === 'keeper') tries++;
    for (let turn = 0; g.battle && !g.battle.over; turn++) {
      assert.ok(turn < 120);
      const b = g.battle, me = g.team[b.me], foe = b.foes[b.them];
      const has = g.team.some((f) => f.species === foe.species);
      const moves = movesOf(me);
      const best = moves.map((m, i) => ({ i, p: m.power * suits(m.kind, creatures[foe.species].kind) })).sort((x, y) => y.p - x.p)[0].i;
      const choice: Choice = b.with === 'wild' && !has && trust(b) > 0.5 ? { do: 'light' } : me.hp < most(me) * 0.3 && g.berries && b.with !== 'wild' ? { do: 'berry' } : { do: 'move', move: best };
      g = choose(g, choice, chance);
      assert.ok(g.team.every((f) => f.hp >= 0 && f.hp <= most(f)));
    }
    if (g.battle!.over === 'lost') lost++;
    g = leaveBattle(g);
  };
  const settle = () => { while (g.say.length || g.battle) { while (g.say.length) g = heard(g); if (g.battle) battle(); } };
  const go = (to: number) => {
    for (;;) {
      const way = route(g, to);
      assert.ok(way, `no way from ${g.at} to ${to} (${tileAt(to)})`);
      if (!way.length) return;
      const before = g.at;
      g = step(g, way[0], chance);
      steps++;
      settle();
      if (g.at === before && way.length === 1) { g = look(g); settle(); return; }
      assert.ok(steps < 20000);
    }
  };
  const nearestRest = () => all('L').map((l) => ({ l, n: route(g, l)?.length ?? 999 })).sort((a, b) => a.n - b.n)[0].l;
  const roam = (until: number) => {
    while (Math.max(...g.team.map((f) => f.level)) < until) {
      if (g.team.filter((f) => f.hp > most(f) * 0.4).length < Math.min(2, g.team.length)) go(nearestRest());
      // The strongest that still can goes first.
      const near = g.roam.flatMap((r) => ('at' in r && r.level <= g.team[0].level + 2 ? [{ at: r.at, n: route(g, r.at)?.length ?? 999 }] : [])).filter((r) => r.n < 999).sort((a, b) => a.n - b.n)[0];
      if (near) go(near.at); else g = step(step(g, 'left', chance), 'right', chance);
      settle();
      assert.ok(steps++ < 20000);
    }
  };
  go(bracken); assert.equal(g.team.length, 1);
  assert.equal(route(g, all('%')[0])?.length ? null : 0, null);
  roam(4); go(all('C')[0]); assert.ok(g.shears);
  for (const t of all('%')) go(t);
  roam(6); go(all('C')[1]);
  go(find('D')); assert.equal(g.place, 'cave');
  for (let i = 0; i < 3; i++) { for (let n = 0; n < 12 && !caveOpen(g); n++) g = hint(g); g = throughDoor(g); }
  assert.ok(g.won.cave); settle();
  assert.equal(free(g, gate), false);
  while (!g.won.watcher) { go(nearestRest()); go(watcher); }
  for (const l of all('l')) go(l);
  assert.ok(free(g, gate));
  roam(train);
  while (!g.won.keeper) { go(find('L')); go(keeper); assert.ok(tries < 40); }
  for (const s of shells) if (!g.done.includes(s)) go(s);
  assert.equal(shellsOf(g), 5);
  return { steps, lost, fights, tries, level: g.team.map((f) => f.level), team: g.team.length };
}
test('Fern Island can be played to the end, and the Keeper isn’t given away', () => {
  const runs = Array.from({ length: 12 }, (_, i) => play(seeded(i + 1), i % 2 ? 8 : 7));
  const first = runs.filter((r) => r.tries === 1).length;
  console.log(JSON.stringify(runs));
  assert.ok(first >= 3 && first <= 11, `won at once: ${first} of 12`);
});
test('a mirror turns back, and a hint only touches what is wrong', () => {
  const g: Game = { ...newGame(), place: 'cave' };
  const m = mirrorsOf(cave[0])[0];
  assert.deepEqual(turnMirror(turnMirror(g, m), m).cave, g.cave);
  assert.equal(hint(g).cave.turned.length, 1);
});
