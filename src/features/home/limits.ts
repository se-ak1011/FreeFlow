import { addDays, dayLabel, daysBetween, fromDay, toDay, today } from '../../lib/dates.ts';
import type { Task } from '../../lib/types.ts';
import type { Urgency } from '../../theme.ts';

/** How long a task may take: so many days, until a date, or as long as it likes. */
export type Limit = 0 | 3 | 7 | 'date' | null;
export type Timed = Pick<Task, 'due_on' | 'limit_from' | 'start_urgency'>;

/** For a day that is still to come: not something to do before it. `limit_from` is the first day it can be done, and `due_on` the last. */
export const waits = ({ limit_from }: { limit_from?: string | null }, now = today()) => Boolean(limit_from && limit_from > now);
/** On that day, not by it. */
export const onDayOnly = (day: string) => ({ due_on: day, limit_from: day });

const rank: Record<Urgency, number> = { red: 0, orange: 1, green: 2 };
/** Days left when a task turns that colour. A week turns orange after two days, three days after one, and both turn red the day before. */
const atHome = { orange: 5, red: 1 };
export type Turns = typeof atHome;

/** How urgent a task is by now. It starts as you set it and only goes up. */
export function urgencyNow({ due_on, limit_from, start_urgency }: Timed, now = today(), turns: Turns = atHome): Urgency {
  if (!due_on) return start_urgency;
  if (waits({ limit_from }, now)) return start_urgency;
  const left = daysBetween(now, due_on);
  // The day you set it, it stays as you set it, unless it has to be done that day.
  if (left > 0 && limit_from === now) return start_urgency;
  const byTime: Urgency = left <= turns.red ? 'red' : left <= turns.orange ? 'orange' : 'green';
  return rank[byTime] < rank[start_urgency] ? byTime : start_urgency;
}

/** The colour that fits with the time there is, for who doesn't choose one. The same steps as later on, but from the first day. */
export function urgencyFor(due_on: string | null, now = today()): Urgency {
  const left = due_on ? daysBetween(now, due_on) : Infinity;
  return left <= atHome.red ? 'red' : left <= atHome.orange ? 'orange' : 'green';
}
export const higher = (a: Urgency, b: Urgency | null) => (b && rank[b] < rank[a] ? b : a);

/** Most urgent first, then what is due soonest. */
export const byUrgency = <T extends { urgency: Urgency; due?: string | null }>(a: T, b: T) =>
  rank[a.urgency] - rank[b.urgency] || (a.due ?? '9999').localeCompare(b.due ?? '9999');

export const limitOf = ({ due_on, limit_from }: Timed, now = today()): Limit => {
  if (!due_on) return null;
  const days = limit_from ? daysBetween(limit_from, due_on) : 0;
  if (days === 0) return limit_from && due_on === now ? 0 : 'date';
  return days === 3 || days === 7 ? days : 'date';
};

export const withLimit = (days: 0 | 3 | 7, now = today()) => ({ due_on: addDays(now, days), limit_from: now });

/** When the colour will change, in words. */
export function forecast(task: Timed, now = today(), turns: Turns = atHome): string {
  if (!task.due_on) return 'Without a time limit the colour stays as it is.';
  let color = urgencyNow(task, now, turns);
  const changes: string[] = [];
  for (let day = addDays(now, 1); day <= task.due_on; day = addDays(day, 1)) {
    const next = urgencyNow(task, day, turns);
    if (next !== color) changes.push(`${next} ${dayLabel(day, now).replace('Tomorrow', 'tomorrow')}`);
    color = next;
  }
  return changes.length ? `Turns ${changes.join(', then ')}.` : `Stays ${color} until it is done.`;
}

/** Older tasks don't know when their limit was set. They were made that day at the latest. */
export const timed = (task: Task): Timed => ({ ...task, limit_from: task.limit_from ?? toDay(new Date(task.created_at)) });

/** Where a to-do can go in one tap: brought forward or put off. Not to the day it has. */
export function daysToMove(due_on: string | null, now = today()): { label: string; day: string }[] {
  const weekday = (fromDay(now).getDay() + 6) % 7; // 0 is Monday
  const [saturday, monday] = [addDays(now, 5 - weekday), addDays(now, 7 - weekday)];
  return [
    { label: 'Today', day: now }, { label: 'Tomorrow', day: addDays(now, 1) },
    ...(weekday < 4 ? [{ label: 'This weekend', day: saturday }] : []),
    ...(weekday < 6 ? [{ label: 'Next Monday', day: monday }] : []),
    { label: 'In a week', day: addDays(now, 7) },
  ].filter((d, i, all) => d.day !== due_on && all.findIndex((o) => o.day === d.day) === i);
}
