import { addDays, dayLabel, daysBetween, fromDay, today } from '../../lib/dates.ts';
import type { Task } from '../../lib/types.ts';
import type { Urgency } from '../../theme.ts';
import { isDeadline } from './serious.ts';

export type Timed = Pick<Task, 'title' | 'due_on' | 'limit_from' | 'start_urgency'> & { serious?: boolean | null; let_go?: boolean; event_id?: string | null };

/** For a day that is still to come: not something to do before it. `limit_from` is the first day it can be done, and `due_on` the last. */
export const waits = ({ limit_from }: { limit_from?: string | null }, now = today()) => Boolean(limit_from && limit_from > now);
/** On that day, not by it. */
export const onDayOnly = (day: string) => ({ due_on: day, limit_from: day });

const rank: Record<Urgency, number> = { red: 0, orange: 1, green: 2 };
/** Days left when a deadline turns that colour. */
const atHome = { orange: 5, red: 1 };
export type Turns = typeof atHome;

/** Has a real limit: a deadline, or something that belongs before an appointment. */
const climbs = (task: Timed) => isDeadline(task) || Boolean(task.due_on && task.event_id);

/** The colour someone chose. Only what has a limit changes by itself, and only upwards: nothing else is worth the hurry. */
export function urgencyNow(task: Timed, now = today(), turns: Turns = atHome): Urgency {
  if (!climbs(task)) return task.start_urgency;
  const left = daysBetween(now, task.due_on!);
  const byTime: Urgency = left <= turns.red ? 'red' : left <= turns.orange ? 'orange' : 'green';
  return rank[byTime] < rank[task.start_urgency] ? byTime : task.start_urgency;
}

/** Most urgent first, then what is due soonest. */
/** For something at a time today: orange from two hours before, red in the last half hour. Nothing once it has begun. */
export const nearing = (minutes: number): Urgency | undefined => (minutes < 0 ? undefined : minutes <= 30 ? 'red' : minutes <= 120 ? 'orange' : 'green');
export const byUrgency = <T extends { urgency: Urgency; due?: string | null }>(a: T, b: T) =>
  rank[a.urgency] - rank[b.urgency] || (a.due ?? '9999').localeCompare(b.due ?? '9999');

/** When the colour will change, in words. */
export function forecast(task: Timed, now = today(), turns: Turns = atHome): string {
  if (!climbs(task)) return 'The colour only changes if you change it.';
  let color = urgencyNow(task, now, turns);
  const changes: string[] = [];
  for (let day = addDays(now, 1); day <= task.due_on!; day = addDays(day, 1)) {
    const next = urgencyNow(task, day, turns);
    if (next !== color) changes.push(`${next} ${dayLabel(day, now).replace('Tomorrow', 'tomorrow')}`);
    color = next;
  }
  return changes.length ? `Turns ${changes.join(', then ')}.` : `Stays ${color} until it is done.`;
}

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

export const dueText = (day: string, now = today()) => (day < now ? `Overdue, ${dayLabel(day, now)}` : `Due ${dayLabel(day, now).replace(/^(Today|Tomorrow)$/, (w) => w.toLowerCase())}`);

/** When a to-do is for. Only a deadline can be overdue: the rest is simply still there. */
export function dayText(item: Pick<Timed, 'title' | 'due_on' | 'serious' | 'let_go'> & { limit_from?: string | null }, now = today()): string {
  const { due_on, limit_from } = item;
  if (!due_on) return 'Whenever';
  if (isDeadline(item)) return dueText(due_on, now);
  if (due_on < now) return `Kept from ${dayLabel(due_on, now).toLowerCase() === 'yesterday' ? 'yesterday' : dayLabel(due_on, now)}`;
  return limit_from && limit_from < due_on && due_on > now ? `By ${dayLabel(due_on, now).replace('Tomorrow', 'tomorrow')}` : dayLabel(due_on, now);
}
