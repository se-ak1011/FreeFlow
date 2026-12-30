import { daysBetween, today } from '../../lib/dates.ts';
import { forecast, urgencyNow, type Timed, type Turns } from '../home/limits.ts';

/** A deadline of a business can be months away. Orange for the last third of the time, red for the last tenth, up to two months and two weeks. */
export function turnsOf({ due_on, limit_from }: Pick<Timed, 'due_on' | 'limit_from'>): Turns | undefined {
  const days = due_on && limit_from ? daysBetween(limit_from, due_on) : 0;
  return days > 0 ? { orange: Math.min(60, Math.ceil(days / 3)), red: Math.min(14, Math.max(1, Math.round(days / 10))) } : undefined;
}
export const todoUrgency = (todo: Timed, now = today()) => urgencyNow(todo, now, turnsOf(todo));
export const todoForecast = (todo: Timed, now = today()) => forecast(todo, now, turnsOf(todo));
