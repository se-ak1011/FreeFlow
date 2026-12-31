import type { Glyph } from '../glyphs';
import { w, type Words } from '../words.ts';

export type Point = readonly [number, number];
/** Something to go over with a finger: lines in the order they are written, on a field of its own. */
export interface Track { id: string; field: Point; lines: string[] }
export interface LetterTrack extends Track { /** A word that begins with it in each language, and a picture of each. */ words: Words; pictures: { en: Glyph | 'bike'; es: Glyph | 'bike' } }

const letter = (id: string, lines: string[], words: Words, en: Glyph | 'bike', es: Glyph | 'bike' = en): LetterTrack => ({ id, field: [100, 100], lines, words, pictures: { en, es } });
/** The first five, which already make words. */
export const letters: LetterTrack[] = [
  letter('m', ['M16 34L16 88', 'M16 54C18 28 50 28 50 54L50 88', 'M50 54C52 28 84 28 84 54L84 88'], w('motorbike', 'moto'), 'bike'),
  letter('a', ['M74 46C64 26 24 28 22 61C22 96 64 94 74 72', 'M76 32L76 88'], w('ant', 'avión'), 'ant', 'airplane'),
  letter('e', ['M23 60L78 60C78 22 23 22 22 60C22 96 62 98 77 78'], w('elephant', 'elefante'), 'elephant'),
  letter('o', ['M50 30C8 30 8 90 50 90C92 90 92 30 50 30'], w('octopus', 'oso'), 'octopus', 'bear'),
  letter('l', ['M50 10L50 90'], w('lemon', 'limón'), 'lemon'),
];
const road = (id: string, d: string): Track => ({ id, field: [160, 100], lines: [d] });
/** What every letter is made of: straight, up and down, round. */
export const roads: Track[] = [
  road('straight', 'M18 60L142 60'), road('hills', 'M16 74C36 74 34 32 54 32C74 32 72 74 92 74C112 74 110 32 144 32'), road('corners', 'M16 78L48 32L80 78L112 32L144 78'),
  road('down', 'M24 20C24 80 80 20 80 58C80 94 136 90 138 62'), road('roundabout', 'M16 84C50 84 118 88 118 50C118 14 58 14 58 50C58 88 120 84 144 84'),
];

/** Points along a line, close enough together to follow. Knows M, L and C with absolute numbers. */
export function along(d: string, step = 2): Point[] {
  const out: Point[] = [];
  let at: Point = [0, 0];
  const go = (length: number, where: (t: number) => Point) => { const n = Math.max(1, Math.ceil(length / step)); for (let i = 1; i <= n; i++) out.push(where(i / n)); };
  for (const [, kind, rest] of d.matchAll(/([MLC])([^MLC]*)/g)) {
    const v = rest.trim().split(/[\s,]+/).map(Number);
    if (kind === 'M') { at = [v[0], v[1]]; out.push(at); continue; }
    const from = at;
    if (kind === 'L') { const to: Point = [v[0], v[1]]; go(Math.hypot(to[0] - from[0], to[1] - from[1]), (t) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]); at = to; continue; }
    const p = [from, [v[0], v[1]], [v[2], v[3]], [v[4], v[5]]] as const;
    const length = p.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
    const mix = (t: number, k: 0 | 1) => (1 - t) ** 3 * p[0][k] + 3 * (1 - t) ** 2 * t * p[1][k] + 3 * (1 - t) * t * t * p[2][k] + t ** 3 * p[3][k];
    go(length, (t) => [mix(t, 0), mix(t, 1)]);
    at = p[3];
  }
  return out;
}

/** How far a finger may be beside the line. Wide, for small hands. */
export const reach = 15;
/** How far along the line someone is once their finger went from one point to the next. Beside the track it waits for them, and nothing is wrong. */
export function follow(points: readonly Point[], done: number, from: Point, to: Point): number {
  const hops = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4));
  let at = done;
  for (let i = 0; i <= hops; i++) {
    const [x, y] = [from[0] + ((to[0] - from[0]) * i) / hops, from[1] + ((to[1] - from[1]) * i) / hops];
    // Whatever lies just ahead and is closest to the finger. Not further, so that a tap can't jump to the end.
    let next = at;
    const away = (p: number) => Math.hypot(points[p][0] - x, points[p][1] - y);
    for (let p = at + 1; p < Math.min(points.length, at + 9); p++) if (away(p) < away(next)) next = p;
    if (away(next) < reach) at = next;
  }
  // The very end counts as reached a little earlier.
  return at >= points.length - 3 ? points.length - 1 : at;
}
export const lineTo = (points: readonly Point[], done: number) => points.slice(0, done + 1).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
