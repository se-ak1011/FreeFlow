import type { Chance } from '../chance.ts';
import { fight, newBattle, type Battle, type Choice } from './battle.ts';
import { creatures, learn, most, nameOf, newFriend, type Friend, type Species } from './creatures.ts';
import { across, all, cave, find, patches, signs, tileAt } from './fern.ts';
import { mirrorsOf, shine, solve } from './mirrors.ts';

export type Way = 'up' | 'down' | 'left' | 'right';
export const ahead: Record<Way, number> = { up: -across, down: across, left: -1, right: 1 };
export interface Line { who?: string; text: string }
/** Who is out and about in a patch of long grass, or how many steps until someone is again. */
export type Roamer = { at: number; species: Species; level: number } | { wait: number };
export interface Game {
  place: 'map' | 'walk' | 'cave'; at: number; way: Way;
  team: Friend[]; berries: number; shears: boolean; oil: number;
  /** Everything on the island that is no longer as it was: opened, cut, picked up, lit. */
  done: number[];
  rest: number; say: Line[]; roam: Roamer[]; battle: Battle | null;
  cave: { room: number; turned: number[] };
  won: { cave: boolean; watcher: boolean; keeper: boolean };
}
const patchStart: Roamer[] = patches.map((_, i) => ({ wait: i % 3 }));
export const newGame = (): Game => ({
  place: 'map', at: find('S'), way: 'up', team: [], berries: 2, shears: false, oil: 0, done: [], rest: find('S'), say: [], roam: patchStart, battle: null, cave: { room: 0, turned: [] }, won: { cave: false, watcher: false, keeper: false },
});

const [gate, lamps, pip, bracken, watcher, keeper] = [find('g'), all('l'), find('N'), find('B'), find('W'), find('K')];
export const gateOpen = (g: Game) => lamps.every((l) => g.done.includes(l));
/** What a tile is right now. */
export function now(g: Game, at: number): string {
  const tile = tileAt(at);
  if (tile === '%' || tile === '*') return g.done.includes(at) ? '.' : tile;
  if (tile === 'B') return g.team.length ? ':' : 'B';
  if (tile === 'g') return gateOpen(g) ? ',' : 'g';
  return tile;
}
const open = '.,:"w*S';
/** Whether one can stand there. */
export const free = (g: Game, at: number) => open.includes(now(g, at));
export const shells = all('*');
export const shellsOf = (g: Game) => shells.filter((s) => g.done.includes(s)).length;

/** What to do next, for who has been away for a while. */
export function next(g: Game): string {
  if (g.won.keeper) return g.team.length < 6 || shellsOf(g) < shells.length ? 'The island is lit. There’s still something to find here.' : 'You’ve found everything on Fern Island.';
  if (!g.team.length) return 'Somebody is waiting on the beach. Go and say hello.';
  if (!g.shears) return 'The thorns are in the way. There’s a shed west of the path.';
  if (!g.done.some((d) => tileAt(d) === '%')) return 'Cut the thorns on the way north.';
  if (gateOpen(g)) return 'The gate is open. The Keeper is up at the lighthouse.';
  if (g.oil) return `Light ${g.oil > 1 ? 'the lamps' : 'a lamp'} at the gate in the north.`;
  if (!g.won.cave && !g.won.watcher) return 'The gate needs oil for two lamps. Try the cave in the west, and the wood in the east.';
  return g.won.cave ? 'One more lamp. The watcher in the wood, in the east, has oil.' : 'One more lamp. There’s oil in the mirror cave, in the west.';
}

const rested = (team: Friend[]) => team.map((f) => ({ ...f, hp: most(f) }));
const pick = <T>(list: readonly T[], chance: Chance) => list[Math.floor(chance() * list.length)];

/** One step, or just turning towards something that is in the way. */
export function step(g: Game, way: Way, chance: Chance): Game {
  if (g.place !== 'walk' || g.battle || g.say.length) return g;
  const to = g.at + ahead[way];
  if (!free(g, to)) return g.way === way ? g : { ...g, way };
  // Without a friend nobody goes past the beach.
  if (!g.team.length && tileAt(to) === ',') return { ...g, way, say: [{ who: 'Pip', text: 'Not all by yourself! Say hello to the little one over there first.' }] };
  let next: Game = { ...g, way, at: to, roam: g.roam.map((r, i) => {
    if ('at' in r) return r;
    if (r.wait > 0) return { wait: r.wait - 1 };
    const p = patches[i];
    const spots = p.tiles.filter((t) => t !== to);
    // The rare one is only there now and then, but not for ever after that.
    const species = p.rare && !g.team.some((f) => f.species === p.rare) && chance() < 0.35 ? p.rare : pick(p.who, chance);
    return { at: pick(spots, chance), species, level: p.level[0] + Math.floor(chance() * (p.level[1] - p.level[0] + 1)) };
  }) };
  if (tileAt(to) === '*' && !g.done.includes(to)) { next = { ...next, done: [...g.done, to] }; const n = shellsOf(next); next.say = [{ text: n < shells.length ? `A sea shell! That’s ${n} of ${shells.length}.` : 'The last shell! They hum a little when they’re all together. Everybody feels wide awake.' }]; if (n === shells.length) next.team = rested(next.team); }
  const met = next.roam.findIndex((r) => 'at' in r && r.at === to);
  if (met < 0) return next;
  const r = next.roam[met] as { at: number; species: Species; level: number };
  if (!next.team.some((f) => f.hp > 0)) return { ...next, roam: next.roam.map((x, i) => (i === met ? { wait: 25 } : x)), say: [{ text: 'It hops away. Your friends are too tired. There’s a lantern to rest at not far from here.' }] };
  const foe = { species: r.species, level: r.level };
  return { ...next, say: [], battle: newBattle('wild', [foe], next.team, `A wild ${nameOf(foe)} looks up from the ${tileAt(to) === 'w' ? 'reeds' : 'grass'}.`), roam: next.roam.map((x, i) => (i === met ? { wait: 18 } : x)) };
}

/** Looks at, opens, cuts or talks to what is right in front. */
export function look(g: Game): Game {
  if (g.place !== 'walk' || g.battle || g.say.length) return g;
  const at = g.at + ahead[g.way];
  const tile = now(g, at);
  const say = (...lines: (string | Line)[]): Game => ({ ...g, say: lines.map((l) => (typeof l === 'string' ? { text: l } : l)) });
  const done = (game: Game): Game => ({ ...game, done: [...game.done, at] });
  const Pip = (text: string): Line => ({ who: 'Pip', text });
  switch (tile) {
    case 'N': return !g.team.length ? say(Pip('An octopus with a lantern! Then it’s true, somebody came.'), Pip('All the lights on the isles went out. The lighthouse here too, and its Keeper won’t talk to anyone since.'), Pip('You’ll want company. That little one has been sitting there all day, pretending not to wait for you.'))
      : g.won.keeper ? say(Pip('Look at it shine! I can read in bed again.')) : say(Pip(next(g)), Pip('And if your friends get tired: rest at a lantern. There’s always one nearby.'));
    case 'B': return { ...say('Bracken sniffs at your lantern. And then sits down right next to you.', 'Bracken comes along!', Pip('Moss puts up with water, water puts out embers, and embers burn moss. Remember that and you’ll be fine.')), team: [newFriend('bracken', 3)] };
    case 's': return say(signs[at]);
    case 'b': return say('Your boat. It can wait.');
    case 'L': return { ...say(g.team.length ? 'You all sit down in the light for a while. Everybody is rested.' : 'Nice and warm.'), team: rested(g.team), rest: g.at };
    case 'C': {
      if (g.done.includes(at)) return say('Empty. Somebody was here before. You, that is.');
      if (at === all('C')[0]) return { ...done(say('Garden shears! A bit rusty, but thorns won’t stop you now.')), shears: true };
      return { ...done(say('Three berries, and a note: “For whoever is hungry.”')), berries: g.berries + 3 };
    }
    case '%': return g.shears ? done(say('Snip, snip. The way is free.')) : say('Thorns, thick as your arm. All eight of them. You’d need something to cut them.');
    case 'g': return say('The gate is shut. There’s a lamp on each side, and both are out.');
    case 'l': return g.done.includes(at) ? say('It burns nicely.') : g.oil ? ((n: Game) => (gateOpen(n) ? { ...n, say: [{ text: 'The second lamp is burning. And slowly, with a lot of noise, the gate opens.' }] } : n))(done({ ...say('The lamp is burning! One to go.'), oil: g.oil - 1 })) : say('An old lamp without any oil.');
    case 'D': return g.won.cave ? say('The mirror cave. It’s bright in there now.') : { ...g, place: 'cave' };
    case 'W': {
      const Watcher = (text: string): Line => ({ who: 'The watcher', text });
      if (g.won.watcher) return say(Watcher('Go on up. And be kind to the old grump.'));
      if (!g.team.some((f) => f.hp > 0)) return say(Watcher('Your friends can hardly stand. Rest first, I’m not going anywhere.'));
      return { ...say(Watcher('Oil? I have some. But it’s for somebody who can look after it.'), Watcher('Show me how you look after them.')), battle: newBattle('watcher', [{ species: 'lampwing', level: 6 }, { species: 'soot', level: 7 }], g.team, 'The watcher sends Lampwing.') };
    }
    case 'K': {
      const Keeper = (text: string): Line => ({ who: 'The Keeper', text });
      if (g.won.keeper) return say(Keeper('Hm. It is rather nice, with the light on. Don’t tell anyone I said so.'));
      if (!g.team.some((f) => f.hp > 0)) return say('Better rest first. There’s a lantern just down the path.');
      return { ...say(Keeper('No visitors.'), Keeper('No lanterns either. I had one, and look what came of it.')), battle: newBattle('keeper', [{ species: 'keeper', level: 9 }], g.team, 'The Keeper gets up. It’s bigger than you thought.') };
    }
    default: return g;
  }
}
/** Whether there is something to look at. */
export const worthALook = (g: Game) => 'NBsbLC%glDWK'.includes(now(g, g.at + ahead[g.way]));
export const heard = (g: Game): Game => ({ ...g, say: g.say.slice(1) });

export function choose(g: Game, choice: Choice, chance: Chance): Game {
  if (!g.battle || (choice.do === 'berry' && !g.berries)) return g;
  if (choice.do === 'light' && (g.battle.with !== 'wild' || g.team.some((f) => f.species === g.battle!.foes[0].species))) return g;
  if (choice.do === 'leave' && g.battle.with !== 'wild') return g;
  if (choice.do === 'swap' && (choice.to === g.battle.me || !(g.team[choice.to]?.hp > 0))) return g;
  const { battle, team } = fight(g.battle, g.team, choice, chance);
  return { ...g, battle, team, berries: g.berries - (choice.do === 'berry' ? 1 : 0) };
}
/** After the last word of a battle. */
export function leaveBattle(g: Game): Game {
  const b = g.battle;
  if (!b?.over) return g;
  const back = { ...g, battle: null };
  if (b.over === 'lost') return { ...back, at: g.rest, way: 'down', team: rested(g.team.map((f) => learn(f, b.with === 'wild' ? 6 : 24).friend)), say: [{ text: `Everybody was too tired. You carried them back to the light, and now they’re rested. Nothing is lost${b.with === 'wild' ? '.' : ', and they learnt a lot.'}` }] };
  if (b.over === 'friend') {
    const foe = b.foes[0];
    return { ...back, team: [...g.team, { species: foe.species, level: foe.level, xp: 0, hp: Math.max(foe.hp, Math.round(most(foe) / 2)) }], say: [{ text: `${nameOf(foe)} comes along! ${creatures[foe.species].about}` }] };
  }
  if (b.over === 'won' && b.with === 'watcher') return { ...back, oil: g.oil + 1, won: { ...g.won, watcher: true }, say: [{ who: 'The watcher', text: 'They trust you. That’s all I wanted to see.' }, { text: 'You got a flask of oil!' }] };
  if (b.over === 'won' && b.with === 'keeper') return { ...back, won: { ...g.won, keeper: true }, team: rested(g.team), say: [{ who: 'The Keeper', text: 'I was so cross about the light that I never tried to light it again.' }, { text: 'You hold up your lantern. The old lamp catches, and the light goes round, far out over the sea.' }, { text: 'Fern Island is lit!' }] };
  // Something to eat is left behind now and then.
  return b.over === 'won' && b.foes[0].level % 2 === 0 && g.berries < 6 ? { ...back, berries: g.berries + 1, say: [{ text: 'It left a berry behind.' }] } : back;
}

export function turnMirror(g: Game, at: number): Game {
  if (g.place !== 'cave' || g.say.length || !mirrorsOf(cave[g.cave.room]).includes(at)) return g;
  const { room, turned } = g.cave;
  const now_ = turned.includes(at) ? turned.filter((t) => t !== at) : [...turned, at];
  return { ...g, cave: { room, turned: now_ } };
}
export const caveOpen = (g: Game) => shine(cave[g.cave.room], g.cave.turned).open;
/** Turns one that is still wrong. */
export function hint(g: Game): Game {
  const answer = solve(cave[g.cave.room]) ?? [];
  const wrong = mirrorsOf(cave[g.cave.room]).find((m) => answer.includes(m) !== g.cave.turned.includes(m) && !caveOpen(g));
  return wrong === undefined ? g : turnMirror(g, wrong);
}
export function throughDoor(g: Game): Game {
  if (!caveOpen(g)) return g;
  if (g.cave.room + 1 < cave.length) return { ...g, cave: { room: g.cave.room + 1, turned: [] } };
  return { ...g, place: 'walk', way: 'down', oil: g.oil + 1, won: { ...g.won, cave: true }, say: [{ text: 'Behind the last door is a shelf, and on it a flask of oil!' }] };
}
export const lead = (g: Game, i: number): Game => (g.battle ? g : { ...g, team: [g.team[i], ...g.team.filter((_, n) => n !== i)] });
export function feed(g: Game, i: number): Game {
  const f = g.team[i];
  return !g.berries || g.battle || f.hp >= most(f) ? g : { ...g, berries: g.berries - 1, team: g.team.map((x, n) => (n === i ? { ...x, hp: Math.min(most(x), x.hp + Math.round(most(x) * 0.6)) } : x)) };
}

/** The way there on foot, or to right in front of it if one can't stand on it. Tall grass with someone in it is walked around if possible. */
export function route(g: Game, to: number, past = false): Way[] | null {
  const blocked = new Set(g.roam.flatMap((r) => ('at' in r && r.at !== to && !past ? [r.at] : [])));
  const from = new Map<number, [number, Way] | null>([[g.at, null]]);
  const queue = [g.at];
  const target = free(g, to);
  for (const at of queue) {
    if (at === to) break;
    for (const way of ['up', 'down', 'left', 'right'] as Way[]) {
      const n = at + ahead[way];
      if (from.has(n) || blocked.has(n) || !(free(g, n) || (n === to && !target && worth(g, to)))) continue;
      from.set(n, [at, way]);
      queue.push(n);
    }
  }
  // Someone is right in the way: then it goes past them.
  if (!from.has(to)) return past || !blocked.size ? null : route(g, to, true);
  const out: Way[] = [];
  for (let at = to; from.get(at); at = from.get(at)![0]) out.unshift(from.get(at)![1]);
  return out;
}
const worth = (g: Game, at: number) => 'NBsbLC%glDWK'.includes(now(g, at));
export { bracken, gate, keeper, pip, watcher };
