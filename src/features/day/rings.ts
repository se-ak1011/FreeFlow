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

export const onRing = (degrees: number, r: number, middle: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [middle + r * Math.sin(a), middle - r * Math.cos(a)];
};
/** Part of a circle. */
export function bend(from: number, to: number, r: number, middle: number): string {
  const [[x, y], [a, b]] = [onRing(from, r, middle), onRing(to, r, middle)];
  return `M${x.toFixed(2)} ${y.toFixed(2)}A${r.toFixed(2)} ${r.toFixed(2)} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${a.toFixed(2)} ${b.toFixed(2)}`;
}
