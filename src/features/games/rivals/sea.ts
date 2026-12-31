import { seeded, shuffled, type Chance, type Level } from '../chance.ts';
import type { Rules, Side } from './rules.ts';

export const wide = 8;
export const ships = [4, 3, 3, 2, 2];
const cells = ships.reduce((a, b) => a + b, 0);
const places = (long: number) => {
  const out: number[][] = [];
  for (let y = 0; y < wide; y++) for (let x = 0; x < wide; x++) {
    if (x + long <= wide) out.push(Array.from({ length: long }, (_, i) => y * wide + x + i));
    if (y + long <= wide) out.push(Array.from({ length: long }, (_, i) => (y + i) * wide + x));
  }
  return out;
};
const allPlaces = ships.map(places);
const near = (a: number, b: number) => Math.abs(a % wide - b % wide) <= 1 && Math.abs(Math.floor(a / wide) - Math.floor(b / wide)) <= 1;

/** Where the ships lie for this number: 0 is water, 1 to 5 is which ship. They never touch. */
export function fleet(seed: number): number[] {
  const chance = seeded(seed);
  for (;;) {
    const sea = Array<number>(wide * wide).fill(0);
    const lain: number[] = [];
    const fits = allPlaces.every((list, i) => {
      const place = shuffled(list, chance).find((p) => p.every((c) => lain.every((o) => !near(c, o))));
      place?.forEach((c) => { sea[c] = i + 1; lain.push(c); });
      return place;
    });
    if (fits) return sea;
  }
}

/** `shots`: what each side found on the other's sea. 0 is not looked at, 1 water, 2 a ship. */
export interface Sea { fleets: [number[] | null, number[] | null]; shots: [number[], number[]]; turn: Side; last: number }
const sunkIn = (sea: readonly number[], shots: readonly number[], ship: number) => sea.every((s, i) => s !== ship || shots[i] === 2);
/** Which of the ships of the other side this side has sunk. */
export const sunk = (s: Sea, side: Side) => { const sea = s.fleets[1 - side]; return sea ? ships.map((_, i) => sunkIn(sea, s.shots[side], i + 1)) : ships.map(() => false); };
const over = (s: Sea) => s.shots.some((shots) => shots.filter((x) => x === 2).length === cells);

/** The first move of each side is the number of its fleet. After that, a move is a place on the other's sea, and who hits goes again. */
export const sea: Rules<Sea> = {
  start: { fleets: [null, null], shots: [Array<number>(wide * wide).fill(0), Array<number>(wide * wide).fill(0)], turn: 0, last: -1 },
  turn: (s) => s.turn,
  moves: (s) => (over(s) ? [] : s.fleets[s.turn] ? s.shots[s.turn].flatMap((x, i) => (x ? [] : [i])) : [0]),
  fits: (s, move) => Number.isInteger(move) && move >= 0 && (s.fleets[s.turn] ? !over(s) && s.shots[s.turn][move] === 0 : true),
  play: (s, move) => {
    const next: Side = s.turn ? 0 : 1;
    if (!s.fleets[s.turn]) return { ...s, fleets: s.turn ? [s.fleets[0], fleet(move)] : [fleet(move), s.fleets[1]], turn: next };
    const hit = s.fleets[next]![move] > 0;
    const mine = s.shots[s.turn].map((x, i) => (i === move ? (hit ? 2 : 1) : x));
    return { ...s, shots: s.turn ? [s.shots[0], mine] : [mine, s.shots[1]], turn: hit ? s.turn : next, last: move };
  },
  winner: (s) => (s.shots[0].filter((x) => x === 2).length === cells ? 0 : 1),
  worth: () => 0,
};

/** Where the phone looks. It only knows what someone in its place would know. */
export function aim(s: Sea, level: Level, chance: Chance = Math.random): number {
  const side = s.turn;
  const shots = s.shots[side];
  const free = shots.flatMap((x, i) => (x ? [] : [i]));
  const down = sunk(s, side);
  const hidden = s.fleets[1 - side]!;
  /** Ships that were hit and still swim. */
  const open = shots.flatMap((x, i) => (x === 2 && !down[hidden[i] - 1] ? [i] : []));
  const lost = shots.flatMap((x, i) => (x === 2 && down[hidden[i] - 1] ? [i] : []));
  if (level === 'gentle' && (!open.length || chance() < 0.4)) return free[Math.floor(chance() * free.length)];
  const score = Array<number>(wide * wide).fill(0);
  allPlaces.forEach((list, ship) => {
    if (down[ship]) return;
    for (const place of list) {
      if (place.some((c) => shots[c] === 1 || lost.some((l) => near(c, l)))) continue;
      const through = place.filter((c) => open.includes(c)).length;
      if (open.length && !through) continue;
      for (const c of place) if (!shots[c]) score[c] = level === 'medium' && !through ? 1 : score[c] + 20 ** through;
    }
  });
  return shuffled(free, chance).reduce((a, b) => (score[b] > score[a] ? b : a));
}
