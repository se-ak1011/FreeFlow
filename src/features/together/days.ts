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
  // Everybody eats. The rest of the kids' day is theirs, until someone does it with them.
  if (slot.forKids && meal.test(slot.title)) return kids ? ['kids', ...grown] : grown;
  if (slot.forKids || slot.kind === 'want') return kids ? ['kids'] : grown;
  if (slot.person) return [slot.person === me ? 'me' : slot.person === partner ? 'partner' : 'me'];
  if (slot.kind === 'work' || slot.kind === 'todo') return ['me'];
  const all = kids && ((slot.kind === 'event' && !forTwo.test(slot.title)) || (slot.kind === 'routine' && meal.test(slot.title)));
  return all ? ['kids', ...grown] : grown;
}
/** The day as it is on the rings. `away`: how many days from today. `doing`: what each of the grown-ups is at right now, by name. */
export const bitsOf = (slots: Slot[], away: number, people: People, doing: { me?: string[]; partner?: string[] } = {}): Bit[] => slots.map((slot) => {
  // Putting a child to bed is done by two: whoever does it is as busy with it as the child is, and it isn't over while they are.
  const with_ = away === 0 && slot.forKids ? (['partner', 'me'] as const).filter((who) => doing[who]?.includes(slot.title)) : [];
  return {
    id: `${away}:${slot.id}`, title: slot.title, from: away * day_ + slot.from, to: away * day_ + Math.max(slot.to, slot.from + 5), rings: [...new Set([...ringsOf(slot, people), ...with_])], slot,
    ...(slot.done && !with_.length && { done: true }), ...(nap.test(slot.title) && !with_.length && { still: true }),
  };
});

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

export type Row = { key: string; at: number } & ({ is: 'day'; day: number } | { is: 'now' } | { is: 'bit'; bit: Bit } | { is: 'free'; until: number; /** Something without a time that fits in. */ fits?: { id: string; title: string } });
/** What is on the road under the clock, in the order it comes: what someone does, when they are free, and where now is. */
export function rowsOf(bits: Bit[], who: string[], now: number, fits: { id: string; title: string }[], first: number, /** Days that have something to say of their own. */ named: number[] = []): Row[] {
  const waiting = [...fits];
  const mine = bits.filter((b) => b.rings.some((r) => who.includes(r)));
  const end = Math.max(first + 1, dayOf(now)) * day_ + 22 * 60;
  const free = freeTimes(bits, who, Math.max(now, first * day_), end).filter(([a, b]) => b - a >= 20);
  const all = [...mine.map((bit) => ({ at: bit.from, bit, free: null })), ...free.map((f) => ({ at: f[0] + 0.01, bit: null, free: f }))].sort((a, b) => a.at - b.at);
  const rows: Row[] = [];
  let day = Number.NaN;
  let said = dayOf(now) < first || dayOf(now) > first + 1;
  const sayNow = () => { said = true; rows.push({ is: 'now', key: 'now', at: now }); };
  for (const one of all) {
    if (!said && one.at > now) sayNow();
    const d = dayOf(one.at);
    if (d !== day) { day = d; if (d !== dayOf(now) || named.includes(d)) rows.push({ is: 'day', key: `day${d}`, at: Math.max(d * day_, rows.at(-1)?.at ?? -Infinity), day: d }); }
    if (one.bit) rows.push({ is: 'bit', key: one.bit.id, at: one.at, bit: one.bit });
    else rows.push({ is: 'free', key: `free${Math.round(one.at)}`, at: one.at, until: one.free![1], ...(waiting.length && one.free![1] - one.at >= 20 && { fits: waiting.shift()! }) });
  }
  if (!said) sayNow();
  return rows;
}
const asks = /\?\s*$|^(what|when|who|where|why|which|how|can|could|should|would|is|are|am|do|does|did|will|show|tell|help|explain|move|change|delete|remove|cancel|plan|i['’]?m|i am|i feel|i can['’]?t|we need to talk)\b/i;
/** Whether someone asks something, instead of writing something down. */
export const isQuestion = (text: string) => asks.test(text.trim());
