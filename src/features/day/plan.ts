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
export interface Loose { id: string; title: string; urgency: Urgency; person: string | null; kind: 'task' | 'todo' }
export interface Slot extends Block {
  id: string; kind: Fixed['kind'] | Loose['kind'] | 'routine' | 'want';
  title: string; color?: string; urgency?: Urgency; person?: string | null; picture?: string | null; child?: string | null; forKids?: boolean;
  done: boolean;
  /** Not at its usual time today: moved out of the way, or by someone. */
  moved?: boolean;
}
export interface DayPlan { slots: Slot[]; /** What didn't fit. */ later: Loose[] }

/** Tasks don't say how long they take. */
const taskLength = 30;
/** Room to breathe between two of them. */
const rest = 30;
const [firstTask, lastTask] = [9 * 60, 20 * 60];
/** How far a meal may move for an appointment. Beyond that it stays, and people work it out. */
const reach = 120;

const overlaps = (a: Block, b: Block) => a.from < b.to && b.from < a.to;
const weekday = (day: string) => fromDay(day).getDay() || 7;
export const isOn = (item: Pick<RoutineItem, 'days'>, day: string) => item.days.includes(weekday(day));

/** When something of the routine happens, given what it has to make room for: as close to its own time as possible. */
export function placed(item: Pick<RoutineItem, 'starts' | 'minutes'>, busy: Block[]): Block {
  const own = toMinute(item.starts);
  const at = (from: Minute) => ({ from, to: from + item.minutes });
  if (!busy.some((b) => overlaps(b, at(own)))) return at(own);
  const options = busy.flatMap((b) => [b.to, b.from - item.minutes]).filter((from) => from >= 0 && from + item.minutes <= 24 * 60 && Math.abs(from - own) <= reach && !busy.some((b) => overlaps(b, at(from))));
  // As close by afterwards as before: then rather later.
  options.sort((a, b) => Math.abs(a - own) - Math.abs(b - own) || b - a);
  return at(options[0] ?? own);
}

const markOf = (marks: DayMark[], id: string) => marks.find((m) => m.item_id === id);

/** The routine of a day, each with its time for today. The kids' part only makes room for what everybody goes to, so that it is the same on every phone. */
export function routineSlots(day: string, routine: RoutineItem[], marks: DayMark[], busy: Block[], shared: Block[]): Slot[] {
  return routine.filter((r) => isOn(r, day)).flatMap((r): Slot[] => {
    const mark = markOf(marks, r.id);
    if (mark?.state === 'skipped') return [];
    const time = mark?.at ? { from: toMinute(mark.at), to: toMinute(mark.at) + r.minutes } : placed(r, r.for_kids ? shared : busy);
    return [{ ...time, id: r.id, kind: 'routine', title: r.title, picture: r.picture, child: r.child_id, forKids: r.for_kids, done: mark?.state === 'done', moved: time.from !== toMinute(r.starts) }];
  });
}

export const wantSlots = (wants: KidWant[]): Slot[] => wants.filter((w) => w.answer === 'yes' && w.at).map((w) => ({ id: w.id, kind: 'want', title: w.title, picture: w.picture, child: w.child_id, forKids: true, from: toMinute(w.at!), to: toMinute(w.at!) + 60, done: false }));

const inOrder = (a: Slot, b: Slot) => a.from - b.from || a.to - b.to || a.title.localeCompare(b.title);

/** Builds a day: appointments stay where they are, the routine makes room for them, and tasks go where there is space. */
export function planDay({ day, now, fixed, routine, marks, wants, loose, most = 5 }: {
  day: string; /** Null on another day than today. */ now: Minute | null;
  fixed: Fixed[]; routine: RoutineItem[]; marks: DayMark[]; wants: KidWant[];
  /** The most important first. */ loose: Loose[]; /** How many of them are enough for a day. */ most?: number;
}): DayPlan {
  const slots: Slot[] = [
    ...fixed.map(({ shared: _, ...f }): Slot => ({ ...f, done: false })),
    ...routineSlots(day, routine, marks, fixed, fixed.filter((f) => f.shared)),
    ...wantSlots(wants),
  ];
  const open: Loose[] = [];
  const wanted = loose.filter((l) => markOf(marks, l.id)?.state !== 'skipped');
  for (const l of wanted) {
    const at = markOf(marks, l.id)?.at;
    if (at) slots.push({ ...l, from: toMinute(at), to: toMinute(at) + taskLength, done: false, moved: true });
    else open.push(l);
  }
  const later: Loose[] = [];
  let from = Math.max(firstTask, now === null ? 0 : Math.ceil(now / 15) * 15);
  let left = most;
  for (const l of open) {
    // Past whatever is in the way.
    for (let hit; (hit = slots.find((s) => overlaps(s, { from, to: from + taskLength })));) from = hit.to;
    from = Math.ceil(from / 15) * 15;
    if (left <= 0 || from + taskLength > lastTask || slots.some((s) => overlaps(s, { from, to: from + taskLength }))) { later.push(l); continue; }
    slots.push({ ...l, from, to: from + taskLength, done: false });
    left--;
    from += taskLength + rest;
  }
  return { slots: slots.sort(inOrder), later };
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
