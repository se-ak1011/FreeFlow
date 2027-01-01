import type { Minute, Slot } from '../day/plan.ts';
import { angleOf } from './round.ts';

export const day_ = 1440;
/** Something on the rings. Its time counts on from midnight of today, so tomorrow at one is 1500. */
export interface Bit {
  id: string; title: string; from: number; to: number;
  /** On whose rings it is. */ rings: string[];
  /** What it is in the day it belongs to. Without it, it is something that was asked. */ slot?: Slot;
  done?: boolean; /** Nobody is busy with it, such as a nap. */ still?: boolean; /** Someone asked for it, and there is no answer yet. */ asks?: boolean;
}
export const dayOf = (m: number) => Math.floor(m / day_);
export const inDay = (m: number): Minute => m - dayOf(m) * day_;

const meal = /^(breakfast|lunch|dinner|tea|supper|snack)\b/i;
const nap = /\b(nap|sleep|asleep|bed ?time|lights out|in bed)\b/i;
const forTwo = /\b(date|just us|two of us|check-?in)\b/i;
export interface People { me: string; partner: string | null; kids: boolean }

/** Whose rings something of a day is on. What is nobody's in particular is everybody's; but a to-do, and the small things of the house, aren't for the kids. */
export function ringsOf(slot: Pick<Slot, 'kind' | 'person' | 'forKids' | 'title'>, { me, partner, kids }: People): string[] {
  const grown = partner ? ['partner', 'me'] : ['me'];
  if (slot.forKids || slot.kind === 'want') return kids ? ['kids'] : grown;
  if (slot.person) return [slot.person === me ? 'me' : slot.person === partner ? 'partner' : 'me'];
  if (slot.kind === 'work' || slot.kind === 'todo') return ['me'];
  const all = kids && ((slot.kind === 'event' && !forTwo.test(slot.title)) || (slot.kind === 'routine' && meal.test(slot.title)));
  return all ? ['kids', ...grown] : grown;
}
/** The day as it is on the rings. `away`: how many days from today. */
export const bitsOf = (slots: Slot[], away: number, people: People): Bit[] => slots.map((slot) => ({
  id: `${away}:${slot.id}`, title: slot.title, from: away * day_ + slot.from, to: away * day_ + Math.max(slot.to, slot.from + 5), rings: ringsOf(slot, people), slot,
  ...(slot.done && { done: true }), ...(nap.test(slot.title) && { still: true }),
}));

/** How far back and ahead the clock shows, around the time it is at: a little less than a whole turn. */
export const [back, ahead] = [45, 640];
export const shown = (b: Bit, view: number) => b.to > view - back && b.from < view + ahead;
/** Its piece of the ring, no further than the clock goes. */
export function pieceOf(b: Bit, view: number): { from: number; to: number; at: number } {
  // Only on the quarter, so that turning the clock doesn't draw everything again all the time.
  const first = Math.floor((view - back) / 15) * 15;
  const start = Math.max(b.from, first);
  const end = Math.min(Math.max(b.to, b.from + 8), first + 690);
  const a = angleOf(start);
  return { from: a, to: a + Math.max(3, (end - start) / 2), at: angleOf(Math.max(b.from, first + 12)) };
}

/** When nobody of these has anything on, by day. Sleeping isn't busy, and neither is what nobody answered. */
export function freeTimes(bits: Bit[], who: string[], from: number, to: number, [wakes, sleeps] = [8 * 60, 22 * 60]): [number, number][] {
  const out: [number, number][] = [];
  const busy = bits.filter((b) => !b.still && !b.asks && !b.done && b.rings.some((r) => who.includes(r))).sort((a, b) => a.from - b.from);
  for (let d = dayOf(from); d <= dayOf(to); d++) {
    let start = Math.max(from, d * day_ + wakes);
    const end = Math.min(to, d * day_ + sleeps);
    for (const b of busy) {
      if (b.to <= start || b.from >= end) continue;
      if (b.from - start >= 15) out.push([start, b.from]);
      start = Math.max(start, b.to);
    }
    if (end - start >= 15) out.push([start, end]);
  }
  return out;
}
export const howLong = (minutes: number) => { const m = Math.round(minutes / 5) * 5; return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };

/** What someone is at, at a time. The last one to begin, and never what waits for an answer. */
export const at = (bits: Bit[], who: string, time: number): Bit | undefined => bits.filter((b) => b.rings.includes(who) && !b.done && !b.asks && b.from <= time && b.to > time).sort((a, b) => b.from - a.from)[0];
export const after = (bits: Bit[], who: string[], time: number): Bit | undefined => bits.filter((b) => b.rings.some((r) => who.includes(r)) && !b.done && b.from > time).sort((a, b) => a.from - b.from)[0];

export type Row = { key: string; at: number; tall: number } & ({ is: 'day'; day: number } | { is: 'now' } | { is: 'bit'; bit: Bit } | { is: 'free'; until: number; /** Something without a time that fits in. */ fits?: { id: string; title: string } });
const tall = { day: 32, now: 24, bit: 48, free: 42 };
/** What is under the clock, in the order it comes: what someone does, when they are free, and where now is. */
export function rowsOf(bits: Bit[], who: string[], now: number, fits: { id: string; title: string }[], first: number, /** Days that have something to say of their own. */ named: number[] = []): Row[] {
  const waiting = [...fits];
  const mine = bits.filter((b) => b.rings.some((r) => who.includes(r)));
  const end = Math.max(first + 1, dayOf(now)) * day_ + 22 * 60;
  const free = freeTimes(bits, who, Math.max(now, first * day_), end).filter(([a, b]) => b - a >= 20);
  const all = [...mine.map((bit) => ({ at: bit.from, bit, free: null })), ...free.map((f) => ({ at: f[0] + 0.01, bit: null, free: f }))].sort((a, b) => a.at - b.at);
  const rows: Row[] = [];
  let day = Number.NaN;
  let said = dayOf(now) < first || dayOf(now) > first + 1;
  const sayNow = () => { said = true; rows.push({ is: 'now', key: 'now', at: now, tall: tall.now }); };
  for (const one of all) {
    if (!said && one.at > now) sayNow();
    const d = dayOf(one.at);
    if (d !== day) { day = d; if (d !== dayOf(now) || named.includes(d)) rows.push({ is: 'day', key: `day${d}`, at: Math.max(d * day_, rows.at(-1)?.at ?? -Infinity), day: d, tall: tall.day }); }
    if (one.bit) rows.push({ is: 'bit', key: one.bit.id, at: one.at, bit: one.bit, tall: tall.bit });
    else rows.push({ is: 'free', key: `free${Math.round(one.at)}`, at: one.at, until: one.free![1], tall: tall.free, ...(waiting.length && one.free![1] - one.at >= 20 && { fits: waiting.shift()! }) });
  }
  if (!said) sayNow();
  return rows;
}
/** How far down a time is in the list, and the other way round. */
export function downTo(rows: Row[], time: number): number {
  let y = 0;
  for (const [i, r] of rows.entries()) {
    if (r.at > time) { if (!i) return 0; const p = rows[i - 1]; return y - p.tall + (p.tall * (time - p.at)) / Math.max(1, r.at - p.at); }
    y += r.tall;
  }
  return Math.max(0, y - (rows.at(-1)?.tall ?? 0));
}
export function timeAt(rows: Row[], y: number): number {
  let top = 0;
  for (const [i, r] of rows.entries()) {
    const next = rows[i + 1];
    if (!next) return r.at;
    if (top + r.tall > y) return r.at + ((next.at - r.at) * (Math.max(0, y) - top)) / r.tall;
    top += r.tall;
  }
  return 0;
}

const asks = /\?\s*$|^(what|when|who|where|why|which|how|can|could|should|would|is|are|am|do|does|did|will|show|tell|help|explain|move|change|delete|remove|cancel|plan|i['’]?m|i am|i feel|i can['’]?t|we need to talk)\b/i;
/** Whether someone asks something, instead of writing something down. */
export const isQuestion = (text: string) => asks.test(text.trim());
