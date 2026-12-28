import type { Minute, Slot } from './plan.ts';
import { onRing, round, type Dot } from './rings.ts';

/** Something of the next twelve hours as a piece of one ring, as long as it takes. In minutes from now. */
export interface Piece { dot: Dot; from: number; to: number; /** Side by side with what happens at the same time. */ lane: number; lanes: number }

/** Shorter than this can't be touched. */
const shortest = 14;
/** The ring stops just before the hand, or it would seem to be now again. */
const last = round - 8;

/** Whether it only has a place because there was room: a to-do without a time. */
export const isLoose = ({ kind, moved }: Pick<Slot, 'kind' | 'moved'>) => (kind === 'task' || kind === 'todo') && !moved;

export function piecesOf(dots: Dot[], now: Minute): Piece[] {
  const pieces = dots.filter((d) => d.away < last).map((dot): Piece => {
    const from = Math.max(0, dot.away);
    const to = Math.min(last, Math.max(from + shortest, dot.slot.to + dot.day * 2 * round - now));
    return { dot, from: Math.min(from, to - shortest), to, lane: 0, lanes: 1 };
  }).sort((a, b) => a.from - b.from || b.to - a.to);
  let group: Piece[] = [];
  const close = () => { const lanes = Math.max(0, ...group.map((p) => p.lane)) + 1; for (const p of group) p.lanes = lanes; group = []; };
  for (const p of pieces) {
    if (!group.some((o) => o.to > p.from)) close();
    // The one with the most room is wide enough for three. More than that lie over each other.
    const taken = group.filter((o) => o.to > p.from).map((o) => o.lane);
    while (taken.includes(p.lane) && p.lane < 2) p.lane++;
    group.push(p);
  }
  close();
  return pieces;
}

/** The shape of a piece, between two circles and two angles. */
export function shapeOf(a: number, b: number, inner: number, outer: number, middle: number): string {
  const [p, q, r, s] = [onRing(a, outer, middle), onRing(b, outer, middle), onRing(b, inner, middle), onRing(a, inner, middle)].map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`);
  const large = b - a > 180 ? 1 : 0;
  return `M${p}A${outer} ${outer} 0 ${large} 1 ${q}L${r}A${inner} ${inner} 0 ${large} 0 ${s}Z`;
}

/** The first time today with nothing that has to be done then, of at least half an hour. */
export function freeFrom(fixed: { from: Minute; to: Minute }[], now: Minute, until = 21 * 60): { from: Minute; to: Minute; /** Nothing comes after it today. */ open: boolean } | null {
  let from = now;
  for (const f of fixed.filter((f) => f.to > now && f.from < until).sort((a, b) => a.from - b.from)) {
    if (f.from - from >= 30) return { from, to: f.from, open: false };
    from = Math.max(from, f.to);
  }
  return until - from >= 30 ? { from, to: until, open: true } : null;
}
