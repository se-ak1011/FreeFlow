import type { Area } from '../../theme.ts';
import type { Minute, Slot } from './plan.ts';

/** From the middle outwards. */
export const rings = ['me', 'us', 'household', 'business'] as const satisfies readonly Area[];
export type Ring = (typeof rings)[number];
/** Once round is twelve hours, like on any clock. */
export const round = 12 * 60;

/** Whose ring something of the day is on. Housemates and people on their own have no ring of the two. */
export function ringOf({ kind, person }: Pick<Slot, 'kind' | 'person'>, me: string, couple: boolean): Ring {
  if (kind === 'work' || kind === 'todo') return 'business';
  if (kind === 'event') return person === me ? 'me' : couple ? 'us' : 'household';
  return kind === 'routine' && person === me ? 'me' : 'household';
}

export interface Dot { slot: Slot; /** Which day it is on: 0 for today, 1 for tomorrow. */ day: 0 | 1; /** Minutes from now, for its place. */ away: number }
/**
 * What is still to come within twelve hours, so that a place on the clock can only mean one time. After noon that goes on into tomorrow.
 * It turns with the day: what is further away comes on by itself as soon as it fits. `later` is that, of today, and once nothing of today is left out, of tomorrow.
 */
export function ahead(today: Slot[], tomorrow: Slot[], now: Minute): { dots: Dot[]; later: Slot[]; /** Which day `later` is of. */ laterDay: 0 | 1 } {
  const open = today.filter((s) => !s.done && s.to > now);
  const fits = (s: Slot) => s.from - now < round;
  const next = tomorrow.filter((s) => !s.done);
  const soon = (s: Slot) => s.from + 2 * round - now < round;
  const dots: Dot[] = [
    ...open.filter(fits).map((slot) => ({ slot, day: 0 as const, away: Math.max(0, slot.from - now) })),
    ...next.filter(soon).map((slot) => ({ slot, day: 1 as const, away: slot.from + 2 * round - now })),
  ].sort((a, b) => a.away - b.away);
  const rest = open.filter((s) => !fits(s));
  return rest.length ? { dots, later: rest, laterDay: 0 } : { dots, later: next.filter((s) => !soon(s)), laterDay: 1 };
}

/** What lights up: the first thing still to come. Only what is going on now is left? Then that. `dots` start with the soonest. */
export const nextOf = (dots: Dot[]): Dot | undefined => dots.find((d) => d.away > 0) ?? dots[0];

/** Degrees from twelve o'clock. */
export const degreesOf = (minute: number) => (((minute % round) + round) % round) / 2;
export const onRing = (degrees: number, r: number, middle: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [middle + r * Math.sin(a), middle - r * Math.cos(a)];
};
/** Part of a circle to write along. In the lower half it goes the other way, or the words would be upside down. */
export function bend(from: number, to: number, r: number, middle: number): string {
  const [[x, y], [a, b]] = [onRing(from, r, middle), onRing(to, r, middle)];
  return `M${x.toFixed(2)} ${y.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${a.toFixed(2)} ${b.toFixed(2)}`;
}
/** Whether words that start here, and take so many degrees, are in the lower half. */
export const low = (from: number, wide: number) => { const at = (from + wide / 2) % 360; return at > 90 && at < 270; };

/** As much of a name as there is room for, or nothing if that says too little. `each`: the width of a letter. */
export function cut(title: string, room: number, each: number): string {
  const most = Math.floor(room / each);
  if (title.length <= most) return title;
  return most < 4 ? '' : `${title.slice(0, most - 1).trimEnd()}…`;
}

/** Where a badge covers nothing: at the top if it can. `taken` are stretches of the ring, in degrees. */
export function freeSpot(taken: { from: number; to: number }[], wide: number): number {
  const clear = (at: number) => !taken.some((t) => [-360, 0, 360].some((k) => t.from + k < at + wide / 2 && t.to + k > at - wide / 2));
  return [0, 180, 270, 90, 30, 330, 150, 210, 60, 300, 120, 240].find(clear) ?? 0;
}

/** The rings with the space there is: thinner when there are more. From the middle outwards, each with its middle line. */
export function sizes(count: number, size: number) {
  const outer = size / 2 - 22;
  const gap = 3;
  const band = Math.min(38, (outer - size * 0.135) / count - gap);
  return { band, radii: Array.from({ length: count }, (_, i) => outer - band / 2 - (count - 1 - i) * (band + gap)), outer, inner: outer - count * (band + gap) };
}
