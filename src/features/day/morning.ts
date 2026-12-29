import { fromDay } from '../../lib/dates.ts';
import type { DayMark, Morning, RoutineItem } from '../../lib/types.ts';
import type { Style } from '../../theme.ts';
import { isOn, toMinute, toTime, type Minute } from './plan.ts';

/** When someone goes to bed and gets up, on weekdays and at the weekend. */
export type Sleep = NonNullable<Style['sleep']>;
export type Part = 'week' | 'end';
export const parts: { value: Part; label: string; days: number[] }[] = [{ value: 'week', label: 'Weekdays', days: [1, 2, 3, 4, 5] }, { value: 'end', label: 'Weekends', days: [6, 7] }];
export const partOfWeek = (day: string): Part => ([0, 6].includes(fromDay(day).getDay()) ? 'end' : 'week');
export const sleepAtFirst: Sleep = { week: { bed: '23:00', up: '07:30' }, end: { bed: '23:30', up: '08:30' } };

const middle = (list: number[]) => { const sorted = [...list].sort((a, b) => a - b); return sorted[Math.floor((sorted.length - 1) / 2)]; };
/** When someone usually gets up on such a day: from their last mornings, and until there are enough, from their sleep schedule. */
export function usuallyUp(mornings: Morning[], day: string, sleep?: Sleep): Minute | null {
  const before = mornings.filter((m) => m.day < day).sort((a, b) => b.day.localeCompare(a.day));
  const alike = before.filter((m) => partOfWeek(m.day) === partOfWeek(day)).slice(0, 10);
  if (alike.length >= 3) return middle(alike.map((m) => toMinute(m.up)));
  return sleep ? toMinute(sleep[partOfWeek(day)].up) : null;
}

/** An hour later than usual is worth asking about. */
const late = 60;
export const sleptIn = (up: Minute, usual: Minute | null) => (usual !== null && up - usual >= late ? up - usual : 0);

/** When Flow may ask whether the day starts. Someone who opens the app in the night isn't up yet, and in the evening it is too late to ask. */
export function isMorning(now: Minute, usual: Minute | null): boolean {
  const at = usual ?? 8 * 60;
  return now >= Math.max(3 * 60, at - 3 * 60) && now <= Math.min(22 * 60, at + 7 * 60);
}

const five = (minute: number) => Math.ceil(minute / 5) * 5;
/**
 * The routine of a day that started at `up`: breakfast is still the first thing, whatever time that is. What comes after it keeps its order.
 * The time between two things shrinks, by half at most, until the day is back on its usual times.
 */
export function fromWaking(routine: RoutineItem[], marks: DayMark[], day: string, up: Minute | null): RoutineItem[] {
  if (up === null) return routine;
  const markOf = (id: string) => marks.find((m) => m.item_id === id);
  const later = new Map<string, number>();
  let last: { usual: number; ends: number; at: number; to: number } | null = null;
  const today = routine.filter((r) => isOn(r, day) && markOf(r.id)?.state !== 'skipped').sort((a, b) => a.starts.localeCompare(b.starts) || a.id.localeCompare(b.id));
  for (const item of today) {
    const mark = markOf(item.id);
    const usual: Minute = toMinute(item.starts);
    const minutes = mark?.minutes ?? item.minutes;
    const pushed: Minute = last === null ? five(up)
      // Two things at the same time stay together.
      : usual < last.ends ? last.at + usual - last.usual : five(last.to + (usual - last.ends) / 2);
    // Someone gave it a time themselves.
    const at: Minute = mark?.at ? toMinute(mark.at) : Math.min(Math.max(usual, pushed), Math.max(usual, 24 * 60 - minutes));
    if (at > usual && !mark?.at) later.set(item.id, at - usual);
    last = { usual, ends: usual + item.minutes, at, to: at + minutes };
  }
  const move = (time: string, by: number) => toTime(Math.min(24 * 60 - 1, toMinute(time) + by));
  return routine.map((r) => {
    const by = later.get(r.id);
    return by ? { ...r, starts: move(r.starts, by), earliest: r.earliest && move(r.earliest, by), latest: r.latest && move(r.latest, by) } : r;
  });
}

/** The same for everyone who sees a child's part of the routine: that waits for the first parent, whoever is looking. */
export function kidsFromWaking(routine: RoutineItem[], marks: DayMark[], day: string, up: Minute | null): RoutineItem[] {
  return routine.filter((r) => r.for_kids).flatMap((r) => fromWaking(routine.filter((o) => o.for_kids && (!o.child_id || o.child_id === r.child_id)), marks, day, up).filter((o) => o.id === r.id));
}

/** For someone who has been up for a while: times to choose from, the latest first. When they usually get up is one of them. */
export function upChoices(now: Minute, usual: Minute | null): Minute[] {
  const known = usual !== null && usual < now ? [Math.round(usual / 5) * 5] : [];
  const steps = [30, 60, 90, 120, 180, 240, 300].map((ago) => Math.floor((now - ago) / 15) * 15).filter((m) => m >= 4 * 60 && known.every((k) => Math.abs(k - m) >= 15));
  return [...known, ...steps.slice(0, 6 - known.length)].filter((m) => m <= now).sort((a, b) => b - a);
}
/** For someone who doesn't remember, or doesn't want to say: the day is as it usually is, and what we know of their mornings stays as it is. */
export const upAsUsual = (now: Minute, usual: Minute | null, routine: RoutineItem[], day: string): Minute =>
  Math.min(now, usual ?? Math.min(now, ...routine.filter((r) => isOn(r, day)).map((r) => toMinute(r.starts))));

/** What someone who has been up since `up` may have done already: whatever would have started by now. */
export const maybeDone = (routine: RoutineItem[], marks: DayMark[], day: string, up: Minute, now: Minute): RoutineItem[] =>
  fromWaking(routine, marks, day, up).filter((r) => isOn(r, day) && !marks.some((m) => m.item_id === r.id && m.state) && toMinute(r.starts) < now).sort((a, b) => a.starts.localeCompare(b.starts));

/** What comes first today, in a few words. */
export function firstUp(routine: RoutineItem[], marks: DayMark[], day: string): string[] {
  return routine.filter((r) => isOn(r, day) && !marks.some((m) => m.item_id === r.id && m.state)).sort((a, b) => a.starts.localeCompare(b.starts)).slice(0, 2).map((r) => r.title);
}

/** "about 1 hour", "about 2½ hours" */
export function about(minutes: number): string {
  const halves = Math.round(minutes / 30);
  const whole = Math.floor(halves / 2);
  return `about ${whole}${halves % 2 ? '½' : ''} hour${halves > 2 ? 's' : ''}`;
}

/** So many things to do are enough after a bad night. */
export const enoughFor = (felt: Morning['felt'] | undefined, usual: number) => (felt === 'poorly' ? 1 : felt === 'tired' ? 2 : usual);
