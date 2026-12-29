import type { Area } from '../../theme.ts';
import type { Minute, Slot } from './plan.ts';

/** The parts of life in the day on Home. */
export const rings = ['me', 'us', 'household', 'business'] as const satisfies readonly Area[];
export type Ring = (typeof rings)[number];
/** Home looks twelve hours ahead. */
export const round = 12 * 60;

/** The time of an empty place that someone touched, so many minutes from now: on the quarter, and still to come. */
export function timeAt(now: Minute, away: number): { day: 0 | 1; minute: Minute } {
  const at = Math.max(Math.ceil((now + away) / 15 - 0.5) * 15, Math.ceil(now / 15) * 15);
  return { day: at >= 2 * round ? 1 : 0, minute: at % (2 * round) };
}

/** Which part of life something of the day belongs to. Housemates and people on their own have none of the two. */
export function ringOf({ kind, person }: Pick<Slot, 'kind' | 'person'>, me: string, couple: boolean): Ring {
  if (kind === 'work' || kind === 'todo') return 'business';
  if (kind === 'event') return person === me ? 'me' : couple ? 'us' : 'household';
  return kind === 'routine' && person === me ? 'me' : 'household';
}

/** The rings of the honeycomb, from yourself outwards: what is only yours, the two of you and the household, closest to the hours. The businesses have their cell. */
export const wideRings = (couple: boolean): Ring[] => (couple ? ['me', 'us', 'household'] : ['me', 'household']);
/** There a to-do that someone took on is theirs too. */
export const wideRingOf = (slot: Pick<Slot, 'kind' | 'person'>, me: string, couple: boolean): Ring => (slot.kind === 'task' && slot.person === me ? 'me' : ringOf(slot, me, couple));

export interface Dot { slot: Slot; /** Which day it is on: 0 for today, 1 for tomorrow. */ day: 0 | 1; /** Minutes from now, for its place. */ away: number }
/**
 * What is still to come within twelve hours. In the afternoon that goes on into tomorrow.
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
/** Part of a circle, also to write along. In the lower half words go the other way, or they would be upside down. */
export function bend(from: number, to: number, r: number, middle: number): string {
  const [[x, y], [a, b]] = [onRing(from, r, middle), onRing(to, r, middle)];
  return `M${x.toFixed(2)} ${y.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${a.toFixed(2)} ${b.toFixed(2)}`;
}
/** Whether words that start here, and take so many degrees, are in the lower half. */
export const low = (from: number, wide: number) => { const at = (from + wide / 2) % 360; return at > 90 && at < 270; };

/** A name on as many lines as it needs, and no more than there are. What still doesn't fit is cut off. */
export function fold(title: string, room: number, each: number, most: number): string[] {
  const letters = Math.floor(room / each);
  if (most < 2 || title.length <= letters) return [cut(title, room, each)].filter(Boolean);
  const end = title.lastIndexOf(' ', letters);
  if (end < 1) return [cut(title, room, each)].filter(Boolean);
  return [title.slice(0, end), cut(title.slice(end + 1), room, each)].filter(Boolean);
}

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

/** The rings with the space there is. One with nothing on it is only a line, so that the others are wide enough to read. From the middle outwards, each with its middle line. */
export function sizes(busy: boolean[], size: number) {
  const outer = size / 2 - 17;
  const [gap, thin] = [2.5, 11];
  const wide = busy.filter(Boolean).length;
  const band = wide ? Math.min(54, (outer - size * 0.118 - (busy.length - wide) * (thin + gap)) / wide - gap) : 0;
  const bands = busy.map((b) => (b ? band : wide ? thin : Math.min(24, (outer - size * 0.118) / busy.length - gap)));
  let edge = outer;
  const radii = [...bands].reverse().map((b) => { const r = edge - b / 2; edge -= b + gap; return r; }).reverse();
  return { bands, radii, outer, inner: edge };
}

/** Places on a ring for things that come after each other, moved apart until none covers another. */
export function beside(places: number[], room: number): number[] {
  const step = Math.min(room, places.length > 1 ? 1 / (places.length - 1) : room);
  const order = places.map((_, i) => i).sort((a, b) => places[a] - places[b]);
  const result = [...places];
  order.forEach((i, n) => { if (n) result[i] = Math.max(result[i], result[order[n - 1]] + step); });
  let most = 1;
  for (const i of [...order].reverse()) { result[i] = Math.min(result[i], most); most = result[i] - step; }
  return result.map((r) => Math.max(0, r));
}
