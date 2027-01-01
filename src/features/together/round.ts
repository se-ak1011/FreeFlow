/** The rings that can be put together and pulled apart: where they are, what is on them, and what a finger touches. Angles are in degrees from twelve o'clock. */

export interface Spot { x: number; y: number; r: number }
/** Who is with whom. The last one of a group is on the outside. */
export type Groups = string[][];

const turn = 360;
export const mod = (n: number, by: number) => ((n % by) + by) % by;
/** The place of a minute on a clock of twelve hours. */
export const angleOf = (minute: number) => mod(minute, 720) / 2;
export const point = (at: { x: number; y: number }, r: number, degrees: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [at.x + Math.sin(a) * r, at.y - Math.cos(a) * r];
};
export const angleTo = (at: { x: number; y: number }, x: number, y: number) => mod((Math.atan2(x - at.x, at.y - y) * 180) / Math.PI, turn);
/** From one place to another, the short way round. */
export const between = (from: number, to: number) => mod(to - from + 180, turn) - 180;

/** The minute under a finger, on the five, as close as it gets to `near`. */
export function minuteAt(degrees: number, near: number): number {
  const m = mod(degrees * 2, 720);
  return Math.round((m + Math.round((near - m) / 720) * 720) / 5) * 5;
}
/** The first time from `from` on that is there on the clock. */
export const minuteFrom = (degrees: number, from: number) => { const m = Math.round(mod(degrees * 2, 720) / 5) * 5; return m + Math.ceil((from - m) / 720) * 720; };
/** Which part of a ring with so many parts. */
export const partAt = (degrees: number, parts: number) => Math.min(parts - 1, Math.floor((mod(degrees, turn) / turn) * parts));
export const middleOf = (part: number, parts: number) => ((part + 0.5) * turn) / parts;

// Together and apart ----------------------------------------------------------------

const tidy = (groups: Groups, order: string[]): Groups => groups.map((g) => [...g].sort((a, b) => order.indexOf(a) - order.indexOf(b))).filter((g) => g.length);
/** On its own, and in front. */
export const apart = (groups: Groups, id: string, order: string[]): Groups => tidy([[id], ...groups.map((g) => g.filter((p) => p !== id))], order);
/** To where another one is. The one in front stays in front, unless nothing is left of it. */
export const join = (groups: Groups, id: string, to: string[], order: string[]): Groups => tidy(groups.map((g) => (g === to ? [...g.filter((p) => p !== id), id] : g.filter((p) => p !== id))), order);
export const inFront = (groups: Groups, group: string[]): Groups => [group, ...groups.filter((g) => g !== group)];
/** Only these in front, and the rest together next to them. */
export const only = (ids: string[], order: string[]): Groups => tidy([ids, order.filter((p) => !ids.includes(p))], order);
/** The same rings as someone left them, without those that are gone and with those that are new. */
export function settledGroups(groups: Groups | undefined, order: string[]): Groups {
  const kept = tidy((groups ?? []).map((g) => g.filter((p) => order.includes(p))), order);
  const missing = order.filter((p) => !kept.some((g) => g.includes(p)));
  return tidy(kept.length ? [[...kept[0], ...missing], ...kept.slice(1)] : [order], order);
}

/** Where each group goes: the first one large, the others small at the side. */
export function placed(groups: Groups, width: number, height: number): Spot[] {
  const [, ...rest] = groups;
  const edge = 41;
  if (!rest.length) return [{ x: width / 2, y: height / 2, r: Math.min(140, width * 0.355, height / 2 - edge) }];
  const r = Math.min(width * 0.275, height / 2 - edge);
  const small = (g: string[]) => (g.length > 1 ? 51 : 45);
  return [{ x: Math.max(width * 0.385, r + edge - 4), y: height / 2, r }, ...rest.map((g, i) => ({ x: width - small(g) - 16, r: small(g), y: rest.length === 1 ? height - small(g) - 24 : i ? height - small(g) - 24 : small(g) + 16 }))];
}
/** How far rings in a group are from each other. */
export const gapOf = (group: string[], big: boolean, r = 140) => (!big ? 19 : Math.min(group.length > 2 ? 25 : 28, r * 0.19));
export const radiusOf = (group: string[], i: number, r: number, big: boolean) => r - (group.length - 1 - i) * gapOf(group, big, r);

/** Of these rings, the one a finger is on. */
export const nearest = <T,>(list: T[], far: (one: T) => number): T | undefined => list.reduce<{ one: T; d: number } | undefined>((best, one) => { const d = far(one); return !best || d < best.d ? { one, d } : best; }, undefined)?.one;

// Silk ------------------------------------------------------------------------------

/** How many threads a ring has, and in how many shades. */
const threads = { big: 16, small: 9 };
export const shades = 4;
const n = (v: number) => v.toFixed(1);
/** A soft line through these points. */
function soft(points: [number, number][], closed: boolean): string {
  const half = ([a, b]: [number, number], [c, d]: [number, number]) => `${n((a + c) / 2)} ${n((b + d) / 2)}`;
  if (closed) { const last = points.at(-1)!; return `M${half(last, points[0])}${points.map((p, i) => `Q${n(p[0])} ${n(p[1])} ${half(p, points[(i + 1) % points.length])}`).join('')}Z`; }
  const [first, ...rest] = points;
  return `M${n(first[0])} ${n(first[1])}${rest.slice(0, -1).map((p, i) => `Q${n(p[0])} ${n(p[1])} ${half(p, rest[i + 1])}`).join('')}L${n(points.at(-1)![0])} ${n(points.at(-1)![1])}`;
}
/** Part of a ring as threads, one path for each shade. Without `to` it is the whole ring, thin: nothing is going on. `middle`: of the drawing. */
export function silk(r: number, middle: number, big: boolean, seed: number, from = 0, to?: number, thick = 1): string[] {
  const count = big ? threads.big : threads.small;
  const [thin, wide] = big ? [6, 16] : [3.5, 8];
  const length = to === undefined ? turn : to - from;
  const steps = Math.max(4, Math.ceil(length / (to === undefined ? 9 : 5)));
  return Array.from({ length: shades }, (_, shade) => Array.from({ length: count / shades + 1 }, (__, k) => shade + k * shades).filter((i) => i < count).map((i) => {
    const f = ((i * 7) % count) / (count - 1) - 0.5;
    const points = Array.from({ length: to === undefined ? steps : steps + 1 }, (__, s): [number, number] => {
      const at = (length * s) / steps;
      const a = ((from + at) * Math.PI) / 180;
      const u = to === undefined ? 0 : Math.max(0, Math.min(1, at / 11, (length - at) / 11));
      const swell = u * u * (3 - 2 * u) * Math.min(1, 0.45 + length / 36) * thick;
      const far = r + f * (thin + wide * swell) * (1 + 0.35 * Math.sin(a * 3 + f * 3 + seed)) + (big ? 1.5 : 0.8) * Math.sin(4 * a + seed * 2);
      return [middle + Math.sin(a) * far, middle - Math.cos(a) * far];
    });
    return soft(points, to === undefined);
  }).join(''));
}
/** A whole ring of threads that keep crossing each other, as if something runs through it. Two of these that turn against each other never look the same twice. `waves`: how often they cross on the way round. */
export function energy(r: number, middle: number, big: boolean, seed: number, waves: number): string[] {
  const count = big ? 10 : 6;
  const wide = big ? 6.2 : 3.4;
  return Array.from({ length: shades }, (_, shade) => Array.from({ length: count }, (__, i) => i).filter((i) => i % shades === shade).map((i) => {
    const points = Array.from({ length: 72 }, (__, s): [number, number] => {
      const a = (s * Math.PI) / 36;
      const far = r + wide * (0.72 + 0.28 * Math.sin(2 * a + seed)) * Math.sin(waves * a + seed + (i / count) * Math.PI * 1.5) + (big ? 1.5 : 0.8) * Math.sin(4 * a + seed * 2);
      return [middle + Math.sin(a) * far, middle - Math.cos(a) * far];
    });
    return soft(points, true);
  }).join(''));
}
/** Part of a circle, as a line. */
export function curve(at: { x: number; y: number }, r: number, from: number, to: number): string {
  const [[a, b], [c, d]] = [point(at, r, from), point(at, r, Math.min(to, from + 359.9))];
  return `M${n(a)} ${n(b)}A${n(r)} ${n(r)} 0 ${to - from > 180 ? 1 : 0} 1 ${n(c)} ${n(d)}`;
}
/** A flat piece of a ring, such as the minutes of a timer. */
export function slice(at: { x: number; y: number }, inner: number, outer: number, from: number, to: number): string {
  const end = Math.min(to, from + 359.9);
  const [[a, b], [c, d], [e, f], [g, h]] = [point(at, outer, from), point(at, outer, end), point(at, inner, end), point(at, inner, from)];
  const large = end - from > 180 ? 1 : 0;
  return `M${n(a)} ${n(b)}A${n(outer)} ${n(outer)} 0 ${large} 1 ${n(c)} ${n(d)}L${n(e)} ${n(f)}A${n(inner)} ${n(inner)} 0 ${large} 0 ${n(g)} ${n(h)}Z`;
}

/** An hour on the clock where nothing is, for a name. `taken`: pieces of the ring, in degrees. */
export function quietSpot(taken: [number, number][], first: number[] = [6, 12, 1, 11, 5, 7, 2, 10, 4, 8, 3, 9]): number {
  const wide = 15;
  const hits = (h: number) => taken.reduce((sum, [a, b]) => { const from = a - wide; const length = b - a + 2 * wide; const d = mod(h * 30 - from, turn); return sum + (d <= length ? 1 : 0); }, 0);
  let best = first[0];
  for (const h of first) if (hits(h) < hits(best)) best = h;
  return best;
}
