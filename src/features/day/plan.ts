import { daysBetween, fromDay } from '../../lib/dates.ts';
import type { DayMark, KidWant, RoutineItem } from '../../lib/types.ts';
import type { Urgency } from '../../theme.ts';
import { paymentDates } from '../money/schedule.ts';

/** Minutes since midnight. */
export type Minute = number;
export const toMinute = (time: string): Minute => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const pad = (n: number) => String(n).padStart(2, '0');
export const toTime = (minute: Minute) => `${pad(Math.floor(minute / 60) % 24)}:${pad(minute % 60)}`;

export interface Block { from: Minute; to: Minute }
/** Something with a time of its own, which the rest is planned around. */
export interface Fixed extends Block { id: string; title: string; color: string; person: string | null; kind: 'event' | 'work'; /** For everybody, so the routine of the kids makes room too. */ shared: boolean }
/** Something that has to be done today, whenever there is room. */
export interface Loose { id: string; title: string; urgency: Urgency; person: string | null; kind: 'task' | 'todo'; /** When it was written down. */ since?: string; due?: string | null }
export interface Slot extends Block {
  id: string; kind: Fixed['kind'] | Loose['kind'] | 'routine' | 'want';
  title: string; color?: string; urgency?: Urgency; person?: string | null; picture?: string | null; child?: string | null; forKids?: boolean;
  done: boolean;
  /** Outside the times someone gave it, because nothing was free. */ outside?: boolean;
  /** Runs into another appointment of the same person. */ clash?: string;
  /** Not at its usual time today: moved out of the way, or by someone. */
  moved?: boolean;
}
export interface DayPlan { slots: Slot[]; /** What didn't fit. */ later: Loose[] }

/** Tasks don't say how long they take. */
export const taskLength = 30;
/** Room to breathe between two of them. */
const rest = 30;
const [firstTask, lastTask] = [9 * 60, 20 * 60];
/** How far something may move for an appointment, or past the times it was given. Beyond that it stays, and people work it out. */
const reach = 120;

const overlaps = (a: Block, b: Block) => a.from < b.to && b.from < a.to;
const weekday = (day: string) => fromDay(day).getDay() || 7;
export const isOn = (item: Pick<RoutineItem, 'days'>, day: string) => item.days.includes(weekday(day));

/** Between which times something of the routine may start. */
function rangeOf(item: Pick<RoutineItem, 'starts' | 'minutes' | 'earliest' | 'latest'>): Block {
  const own = toMinute(item.starts);
  if (!item.earliest || !item.latest) return { from: Math.max(0, own - reach), to: Math.min(24 * 60 - item.minutes, own + reach) };
  const from = toMinute(item.earliest);
  return { from, to: Math.max(from, toMinute(item.latest) - item.minutes) };
}

/**
 * When something of the routine happens, given the appointments it has to make room for: as close to its own time as possible, within its range.
 * `others`: the rest of the routine, which it rather doesn't land on.
 */
export function placed(item: Pick<RoutineItem, 'starts' | 'minutes' | 'earliest' | 'latest'>, busy: Block[], others: Block[] = []): Block {
  const own = toMinute(item.starts);
  const range = rangeOf(item);
  const at = (from: Minute) => ({ from, to: from + item.minutes });
  const free = (from: Minute, of: Block[]) => !of.some((b) => overlaps(b, at(from)));
  if (free(own, busy)) return at(own);
  const all = [...busy, ...others];
  const options = [...all.flatMap((b) => [b.to, b.from - item.minutes]), range.from, range.to].filter((from) => from >= 0 && from + item.minutes <= 24 * 60 && free(from, busy));
  const within = (from: Minute) => from >= range.from && from <= range.to;
  // Past the times someone gave it only if there is nothing left in between.
  const past = (from: Minute) => (item.earliest ? Math.max(range.from - from, from - range.to) : Infinity);
  const rank = (from: Minute) => (within(from) ? (free(from, all) ? 0 : 1) : 2);
  const [best] = options.filter((from) => within(from) || past(from) <= reach)
    // As close by afterwards as before: then rather later.
    .sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? past(a) - past(b) : 0) || Math.abs(a - own) - Math.abs(b - own) || b - a);
  return at(best ?? own);
}

const markOf = (marks: DayMark[], id: string) => marks.find((m) => m.item_id === id);

/** The routine of a day, each with its time for today. The kids' part only makes room for what everybody goes to, so that it is the same on every phone. */
export function routineSlots(day: string, routine: RoutineItem[], marks: DayMark[], busy: Block[], shared: Block[]): Slot[] {
  const today = routine.filter((r) => isOn(r, day) && markOf(marks, r.id)?.state !== 'skipped').map((r) => {
    const mark = markOf(marks, r.id);
    const item = { ...r, minutes: mark?.minutes ?? r.minutes };
    const from = toMinute(mark?.at ?? r.starts);
    const own = { from, to: from + item.minutes };
    return { item, state: mark?.state, time: mark?.at || !(r.for_kids ? shared : busy).some((b) => overlaps(b, own)) ? own : null };
  }).sort((a, b) => a.item.starts.localeCompare(b.item.starts) || a.item.id.localeCompare(b.item.id));
  // A child's own tablet doesn't know the rest of the routine, so what they see can't depend on it.
  const counts = (of: RoutineItem, other: RoutineItem) => !of.for_kids || (other.for_kids && (!other.child_id || other.child_id === of.child_id));
  // What keeps its time stands first. The rest finds a place around it, one after the other.
  for (const t of today) t.time ??= placed(t.item, t.item.for_kids ? shared : busy, today.flatMap((o) => (o.time && counts(t.item, o.item) ? [o.time] : [])));
  return today.map(({ item: r, state, time }): Slot => {
    const outside = Boolean(r.earliest && r.latest && (time!.from < toMinute(r.earliest) || time!.to > toMinute(r.latest)));
    return { ...time!, id: r.id, kind: 'routine', title: r.title, picture: r.picture, child: r.child_id, forKids: r.for_kids, done: state === 'done', moved: time!.from !== toMinute(r.starts), ...(outside && { outside }) };
  });
}

export const wantSlots = (wants: KidWant[]): Slot[] => wants.filter((w) => w.answer === 'yes' && w.at).map((w) => ({ id: w.id, kind: 'want', title: w.title, picture: w.picture, child: w.child_id, forKids: true, from: toMinute(w.at!), to: toMinute(w.at!) + 60, done: false }));

const inOrder = (a: Slot, b: Slot) => a.from - b.from || a.to - b.to || a.title.localeCompare(b.title);

/** Whether two things can get in each other's way: they are for the same person, or one is for everybody. */
const meets = (a: { person?: string | null }, b: { person?: string | null }) => !a.person || !b.person || a.person === b.person;

/** What has waited longest without being urgent gets the last place of a day, or it would always lose to what is. `loose`: the most urgent first. */
export function withSmall(loose: Loose[], most: number): Loose[] {
  if (most < 3 || loose.length <= most || loose[most - 1].urgency === 'red') return loose;
  const small = loose.filter((l) => l.urgency === 'green' && l.since).sort((a, b) => a.since!.localeCompare(b.since!))[0];
  if (!small || loose.indexOf(small) < most) return loose;
  const others = loose.filter((l) => l !== small);
  return [...others.slice(0, most - 1), small, ...others.slice(most - 1)];
}

/** What can't wait first, whichever it is about. After that home and the business take turns, so that neither fills the day. */
export function takeTurns(home: Loose[], work: Loose[]): Loose[] {
  const red = (l: Loose) => l.urgency === 'red';
  const [a, b] = [home.filter((l) => !red(l)), work.filter((l) => !red(l))];
  return [...home.filter(red), ...work.filter(red), ...Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean)];
}

/** Builds a day: appointments stay where they are, the routine makes room for them, and to-dos go where there is space for who does them. */
export function planDay({ day, now, fixed, routine, marks, wants, loose, partner, most = 5, mostTheirs = most, mostWork = most }: {
  day: string; /** Null on another day than today. */ now: Minute | null;
  fixed: Fixed[]; routine: RoutineItem[]; marks: DayMark[]; wants: KidWant[];
  /** The most important first. */ loose: Loose[]; partner?: string; /** How many of them are enough for a day. */ most?: number; mostTheirs?: number; /** Of the business, which has a share of its own. */ mostWork?: number;
}): DayPlan {
  const appointments = fixed.map(({ shared: _, ...f }): Slot => {
    const clash = fixed.find((o) => o.id !== f.id && meets(o, f) && overlaps(o, f));
    return { ...f, done: false, ...(clash && { clash: clash.title }) };
  });
  const slots: Slot[] = [...appointments, ...routineSlots(day, routine, marks, fixed, fixed.filter((f) => f.shared)), ...wantSlots(wants)];
  const open: Loose[] = [];
  for (const l of loose) {
    const mark = markOf(marks, l.id);
    if (mark?.state === 'skipped') continue;
    if (mark?.at) slots.push({ ...l, from: toMinute(mark.at), to: toMinute(mark.at) + (mark.minutes ?? taskLength), done: false, moved: true });
    else open.push(l);
  }
  const later: Loose[] = [];
  const start = Math.max(firstTask, now === null ? 0 : Math.ceil(now / 15) * 15);
  const left = { mine: most, theirs: mostTheirs, work: mostWork };
  const chosen: Slot[] = [];
  for (const l of open) {
    const whose = l.person && l.person === partner ? 'theirs' : l.kind === 'todo' ? 'work' : 'mine';
    const length = markOf(marks, l.id)?.minutes ?? taskLength;
    const inTheWay = [...slots.filter((s) => meets(s, l)), ...chosen.filter((s) => meets(s, l)).map((s) => ({ from: s.from - rest, to: s.to + rest }))];
    // Past whatever is in the way.
    let from = start;
    for (let hit; (hit = inTheWay.find((s) => overlaps(s, { from, to: from + length })));) from = Math.ceil(hit.to / 15) * 15;
    if (left[whose] <= 0 || from + length > lastTask) { later.push(l); continue; }
    chosen.push({ ...l, from, to: from + length, done: false });
    left[whose]--;
  }
  return { slots: [...slots, ...chosen].sort(inOrder), later };
}

/** Only what one of the two has to do or be at, or everything. What is for everybody belongs to each of them; a to-do for either is on nobody's own list. */
export function onlyFor<S extends { kind: Slot['kind']; person?: string | null }>(list: S[], person: string | null): S[] {
  return person ? list.filter((s) => s.person === person || (!s.person && s.kind !== 'task' && s.kind !== 'todo')) : list;
}

/** How tall a minute is when there is nothing small in it. */
export const perMinute = 0.95;
export interface Placement { top: number; height: number; /** Side by side with what happens at the same time. */ column: number; columns: number }
/** Where everything goes on a day from `first` until `last`: as tall as it takes, and never too small to read. */
export function layoutDay(slots: Block[], first: Minute, last: Minute, smallest = 40): { places: Placement[]; y: (minute: Minute) => number; height: number } {
  const marks = [...new Set([first, last, ...slots.flatMap((s) => [s.from, s.to]), ...Array.from({ length: Math.floor((last - first) / 60) + 1 }, (_, i) => first + i * 60)])].filter((m) => m >= first && m <= last).sort((a, b) => a - b);
  const pieces = marks.slice(1).map((to, i) => ({ from: marks[i], to, height: (to - marks[i]) * perMinute }));
  // The short ones first: what makes room for them may already be enough for a longer one around them.
  for (const s of [...slots].sort((a, b) => a.to - a.from - (b.to - b.from))) {
    const mine = pieces.filter((p) => p.from >= s.from && p.to <= s.to);
    const height = mine.reduce((n, p) => n + p.height, 0);
    if (height > 0 && height < smallest) for (const p of mine) p.height *= smallest / height;
  }
  const y = (minute: Minute) => pieces.reduce((n, p) => n + (minute >= p.to ? p.height : minute > p.from ? (p.height * (minute - p.from)) / (p.to - p.from) : 0), 0);
  const columns = slots.map(() => 0);
  const places = slots.map((s) => ({ top: y(s.from), height: y(s.to) - y(s.from), column: 0, columns: 1 }));
  // Things that overlap, directly or through another, share the width.
  const order = slots.map((_, i) => i).sort((a, b) => slots[a].from - slots[b].from || slots[b].to - slots[a].to);
  let group: number[] = [];
  let until = -1;
  const close = () => { const wide = Math.max(...group.map((i) => columns[i])) + 1; for (const i of group) places[i].columns = wide; };
  for (const i of order) {
    if (group.length && slots[i].from >= until) { close(); group = []; until = -1; }
    const taken = group.filter((o) => overlaps(slots[o], slots[i])).map((o) => columns[o]);
    while (taken.includes(columns[i])) columns[i]++;
    places[i].column = columns[i];
    group.push(i);
    until = Math.max(until, slots[i].to);
  }
  if (group.length) close();
  return { places, y, height: y(last) };
}

export const parts = [{ id: 'morning', label: 'Morning', until: 12 * 60 }, { id: 'afternoon', label: 'Afternoon', until: 17 * 60 }, { id: 'evening', label: 'Evening', until: Infinity }] as const;
export const partOf = (minute: Minute) => parts.find((p) => minute < p.until)!.id;

export interface BusyTime { event_date: string; end_date: string | null; start_time: string; end_time: string | null; repeats: 'once' | 'weekly' | 'monthly' | 'yearly'; repeats_until: string | null }
/** An hour, if nobody said how long it takes. */
export const lengthOf = (start: string, end: string | null): Block => { const from = toMinute(start); return { from, to: Math.max(from + 5, end ? toMinute(end) : Math.min(from + 60, 24 * 60)) }; };
/** When everybody is busy on a day, for who can't see with what. */
export const busyOn = (times: BusyTime[], day: string): Block[] => times
  .filter((t) => paymentDates({ repeats: t.repeats, starts_on: t.event_date, ends_on: t.repeats_until }, day, day).length)
  .map((t) => (t.end_date && daysBetween(t.event_date, t.end_date) > 0 ? { from: toMinute(t.start_time), to: 24 * 60 } : lengthOf(t.start_time, t.end_time)));

/** Room for something in the rest of the day, on the half hour. */
export function freeTime(slots: Block[], after: Minute, length = 60): string {
  for (let from = Math.ceil(Math.max(after, firstTask) / 30) * 30; from + length <= 21 * 60; from += 30) if (!slots.some((s) => overlaps(s, { from, to: from + length }))) return toTime(from);
  return toTime(Math.min(23 * 60, Math.ceil(after / 30) * 30));
}
