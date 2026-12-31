import type { Area } from '../../theme.ts';
import type { Minute, Slot } from './plan.ts';

/** The parts of life in the day on Home, from yourself outwards. The household is closest to the hours, unless the businesses have a ring too. */
export const rings = ['me', 'us', 'household', 'business'] as const satisfies readonly Area[];
export type Ring = (typeof rings)[number];
/** Home looks twelve hours ahead. */
export const round = 12 * 60;

/** The time of an empty place that someone touched, so many minutes from now: on the quarter, and still to come. */
export function timeAt(now: Minute, away: number): { day: 0 | 1; minute: Minute } {
  const at = Math.max(Math.ceil((now + away) / 15 - 0.5) * 15, Math.ceil(now / 15) * 15);
  return { day: at >= 2 * round ? 1 : 0, minute: at % (2 * round) };
}

/** The rings of the clock: three, or two for someone without a partner. The businesses have their cell, and a ring only if someone wants that. */
export const ringsFor = (couple: boolean, work: boolean): Ring[] => rings.filter((r) => (r !== 'us' || couple) && (r !== 'business' || work));

/** Which part of life something of the day belongs to. A to-do is on someone's own ring when nobody else sees it, and on the one of the household when it is shared, whoever does it. Housemates and people on their own have none of the two. */
export function ringOf({ kind, person, own }: Pick<Slot, 'kind' | 'person' | 'own'>, me: string, couple: boolean): Ring {
  if (kind === 'work' || kind === 'todo') return 'business';
  if (kind === 'event') return person === me ? 'me' : couple ? 'us' : 'household';
  return own ? 'me' : 'household';
}

export interface Dot { slot: Slot; /** Which day it is on: 0 for today, 1 for tomorrow. */ day: 0 | 1; /** Minutes from now, for its place. */ away: number; /** Of today and over: ticked off, or still waiting for that. */ past?: 'done' | 'open' }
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

/** What someone ticks off themselves. An appointment is simply over. */
export const ticks = ({ kind }: Pick<Slot, 'kind'>) => kind === 'routine' || kind === 'task' || kind === 'todo';
/** From here on tomorrow comes into view, and what is done today makes room for it. */
export const evening = 20 * 60;

/**
 * All of today around the clock, each at its own time. What is done stays, and what isn't ticked off yet too, or nobody could find it any more.
 * Tomorrow only comes on in the evening.
 */
export function wholeDay(today: Slot[], tomorrow: Slot[], now: Minute): Dot[] {
  const late = now >= evening;
  const turn = (away: number) => ((away % round) + round) % round;
  return [
    ...today.flatMap((slot): Dot[] => {
      const past = slot.done || (slot.to <= now && !ticks(slot)) ? 'done' as const : slot.to <= now ? 'open' as const : undefined;
      if (past === 'done' && late) return [];
      return [{ slot, day: 0, away: past ? turn(slot.from - now) : Math.max(0, slot.from - now) % round, ...(past && { past }) }];
    }),
    ...(late ? tomorrow.filter((s) => !s.done && s.from + 2 * round - now < round).map((slot): Dot => ({ slot, day: 1, away: slot.from + 2 * round - now })) : []),
  ].sort((a, b) => a.away - b.away);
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

/** How wide a letter of this name is on average, for letters of one high: an l takes less than an m. */
export const letter = (title: string) => (title ? [...title].reduce((sum, c) => sum + (/[fijlrtI.,’' ]/.test(c) ? 0.36 : /[mwMW]/.test(c) ? 0.86 : /[A-Z]/.test(c) ? 0.68 : 0.57), 0) / title.length : 0.56);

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

/** One track of the clock. The household has two on its ring: the morning, and around it the rest of the day. */
export interface Lane { key: string; ring: Ring; half?: 0 | 1; /** The half of the day that it is now: a little wider, and lit. */ lit?: boolean; /** Its middle line. */ r: number; band: number }
/** The rings with the space there is, from the middle outwards. The household's is a third wider, because there are two in it. */
export function lanesOf(rings_: Ring[], size: number, now: Minute): { lanes: Lane[]; outer: number; inner: number } {
  const outer = size / 2 - 17;
  const gap = 2.5;
  const share = (ring: Ring) => (ring === 'household' ? 1.35 : 1);
  const unit = Math.min(54, (outer - size * 0.118 - gap * rings_.length) / rings_.reduce((sum, r) => sum + share(r), 0));
  let edge = outer;
  const lanes: Lane[] = [];
  for (const ring of [...rings_].reverse()) {
    const band = unit * share(ring);
    if (ring === 'household') {
      const am = now < round;
      const later = band * (am ? 0.43 : 0.57);
      lanes.unshift({ key: 'morning', ring, half: 0, lit: am, r: edge - later - (band - later) / 2, band: band - later }, { key: 'later', ring, half: 1, lit: !am, r: edge - later / 2, band: later });
    }
    else lanes.unshift({ key: ring, ring, r: edge - band / 2, band });
    edge -= band + gap;
  }
  return { lanes, outer, inner: edge };
}
/** Before noon, or after it. */
export const halfOf = ({ slot }: Pick<Dot, 'slot'>): 0 | 1 => (slot.from % (2 * round) < round ? 0 : 1);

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
