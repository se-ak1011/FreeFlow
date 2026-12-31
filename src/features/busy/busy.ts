import type { Activity, DayMark, RoutineItem } from '../../lib/types.ts';
import { toTime, type Block, type Minute } from '../day/plan.ts';

/** Somebody forgets to press End. After this long it's over anyway. */
export const longest = 12 * 3_600_000;
const start = (a: Pick<Activity, 'started_at'>) => new Date(a.started_at).getTime();
/** What someone is doing right now, if they said so: it can be more than one thing. What was started last comes first. */
export const doing = (all: Activity[], person: string | undefined, now: number) => all.filter((a) => a.person_id === person && !a.ended_at && now - start(a) < longest);

const minuteOf = (stamp: string): Minute => { const d = new Date(stamp); return d.getHours() * 60 + d.getMinutes(); };
export const clockOf = (stamp: string) => toTime(minuteOf(stamp));
/** "less than a minute", "23 minutes", "1 hour 5" */
export function howLong(a: Pick<Activity, 'started_at' | 'ended_at'>, now: number) {
  const minutes = Math.floor(Math.max(0, (a.ended_at ? new Date(a.ended_at).getTime() : now) - start(a)) / 60_000);
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return !minutes ? 'just started' : !hours ? `${minutes} minute${minutes === 1 ? '' : 's'}` : `${hours} hour${hours === 1 ? '' : 's'}${rest ? ` ${rest}` : ''}`;
}
/** "Since 10:05, until about 11:00". Once that time is past, nobody knows. */
export const sinceUntil = (a: Activity, now: number) => `Since ${clockOf(a.started_at)}${a.ends_about && new Date(a.ends_about).getTime() > now ? `, until about ${clockOf(a.ends_about)}` : ''}`;
/** Much later than planned, or simply long: they may have forgotten it. */
export const forgotten = (a: Activity, now: number) => now > (a.ends_about ? Math.max(new Date(a.ends_about).getTime(), start(a)) + 3_600_000 : start(a) + 3 * 3_600_000);

/** When something on `day` really happened, for whoever did it last. `minute` is now. Nothing if nobody started it. */
export function reallyWas(all: Activity[], id: string, day: string, minute: Minute | null): (Block & { running: boolean }) | undefined {
  const a = all.filter((x) => x.item_id === id && x.day === day).sort((x, y) => y.started_at.localeCompare(x.started_at))[0];
  if (!a || (!a.ended_at && minute === null)) return undefined;
  const from = minuteOf(a.started_at);
  const to = a.ended_at ? minuteOf(a.ended_at) : minute!;
  // Past midnight belongs to the next day.
  return { from, to: Math.max(from + 5, to < from ? 24 * 60 : to), running: !a.ended_at };
}

/** The day as people planned it, with what they started at the time they did, so that the rest moves along. Nothing of this is saved. */
export function marksWith(marks: DayMark[], all: Activity[], day: string, minute: Minute | null, routine: Pick<RoutineItem, 'id' | 'minutes'>[], usual: Minute): DayMark[] {
  const next = new Map(marks.map((m) => [m.item_id, m]));
  for (const { item_id, kind } of all) {
    if (!item_id || !['routine', 'task', 'todo'].includes(kind)) continue;
    const was = reallyWas(all, item_id, day, minute);
    const mark = next.get(item_id);
    // A to-do that was stopped halfway still has to find a place later on.
    if (!was || mark?.state === 'skipped' || (kind !== 'routine' && !was.running)) continue;
    const planned = mark?.minutes ?? routine.find((r) => r.id === item_id)?.minutes ?? usual;
    next.set(item_id, { day, item_id, state: mark?.state ?? null, at: toTime(was.from), minutes: Math.min(24 * 60 - was.from, was.running ? Math.max(planned, was.to - was.from) : was.to - was.from) });
  }
  return [...next.values()];
}

/** What it is remembered by that someone doesn't enjoy something: the thing itself if it comes back, otherwise its name. */
export const dullKey = (a: Pick<Activity, 'kind' | 'item_id' | 'title'>) => (a.kind === 'routine' ? a.item_id! : a.title.trim().toLowerCase());
