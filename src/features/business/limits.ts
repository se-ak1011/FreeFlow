import { addDays, daysBetween, today } from '../../lib/dates.ts';
import { forecast, urgencyNow, type Timed, type Turns } from '../home/limits.ts';

/** Business takes longer than the dishes: weeks and months, a date, or as long as it likes. In days. */
export const lengths = [{ value: 7, label: '1 week' }, { value: 30, label: '1 month' }, { value: 91, label: '3 months' }, { value: 182, label: '6 months' }] as const;
export type Length = (typeof lengths)[number]['value'] | 'date' | null;

/** Orange for the last third of the time, red for the last tenth. So the longer something may take, the earlier it says so, up to two months and two weeks. */
export function turnsOf({ due_on, limit_from }: Timed): Turns | undefined {
  const days = due_on && limit_from ? daysBetween(limit_from, due_on) : 0;
  return days > 0 ? { orange: Math.min(60, Math.ceil(days / 3)), red: Math.min(14, Math.max(1, Math.round(days / 10))) } : undefined;
}
export const todoUrgency = (todo: Timed, now = today()) => urgencyNow(todo, now, turnsOf(todo));
export const todoForecast = (todo: Timed, now = today()) => forecast(todo, now, turnsOf(todo));

export const lengthOf = ({ due_on, limit_from }: Timed): Length => {
  if (!due_on) return null;
  const days = limit_from ? daysBetween(limit_from, due_on) : 0;
  return lengths.find((l) => l.value === days)?.value ?? 'date';
};
export const withLength = (days: number, now = today()) => ({ due_on: addDays(now, days), limit_from: now });

/** The day it turns red by itself, if that is before it is due. */
export function redOn(todo: Timed): string | null {
  const turns = turnsOf(todo);
  if (!turns || todo.start_urgency === 'red') return null;
  const day = addDays(todo.due_on!, -turns.red);
  return day > todo.limit_from! ? day : null;
}
