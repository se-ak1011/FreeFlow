import type { Area } from '../../theme.ts';
import type { Minute, Slot } from './plan.ts';

/** From the middle outwards. */
export const rings = ['me', 'us', 'household', 'business'] as const satisfies readonly Area[];
/** The business has a wheel of its own, with what can be done at any time apart from what has a time. */
export const workRings = ['plan', 'todo'] as const;
export type Ring = (typeof rings)[number] | (typeof workRings)[number];
/** Home is two wheels: life, and the business. */
export type Wheel = 'life' | 'work';
/** Once round is twelve hours, like on any clock. */
export const round = 12 * 60;

/** Which ring of the wheel for the business. */
export const workRingOf = ({ kind }: Pick<Slot, 'kind'>): Ring | null => (kind === 'todo' ? 'todo' : kind === 'work' ? 'plan' : null);

/** Which ring someone touched, and what time it is there: the next time it is that late, on the quarter. */
export function placeAt(x: number, y: number, { size, radii, bands, now }: { size: number; radii: number[]; bands: number[]; now: Minute }): { ring: number; day: 0 | 1; minute: Minute } | null {
  const [dx, dy] = [x - size / 2, y - size / 2];
  const r = Math.hypot(dx, dy);
  const ring = radii.findIndex((at, i) => Math.abs(r - at) <= bands[i] / 2 + 1.5);
  if (ring < 0) return null;
  const degrees = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const away = (((degrees - degreesOf(now)) % 360) + 360) % 360 * 2;
  const minute = Math.ceil((now + away) / 15 - 0.5) * 15;
  const later = Math.max(minute, Math.ceil(now / 15) * 15);
  return { ring, day: later >= 2 * round ? 1 : 0, minute: later % (2 * round) };
}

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

/** What comes next, in one line. */
export const nextLine = (when: string, title: string) => `${when}: ${title}`;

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
export function sizes(busy: boolean[], size: number, most = 54) {
  const outer = size / 2 - 17;
  const [gap, thin] = [2.5, 11];
  const wide = busy.filter(Boolean).length;
  const band = wide ? Math.min(most, (outer - size * 0.118 - (busy.length - wide) * (thin + gap)) / wide - gap) : 0;
  const bands = busy.map((b) => (b ? band : wide ? thin : Math.min(24, (outer - size * 0.118) / busy.length - gap)));
  let edge = outer;
  const radii = [...bands].reverse().map((b) => { const r = edge - b / 2; edge -= b + gap; return r; }).reverse();
  return { bands, radii, outer, inner: edge };
}
