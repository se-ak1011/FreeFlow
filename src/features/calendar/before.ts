import { addDays, daysBetween, today } from '../../lib/dates.ts';
import type { HouseEvent } from '../../lib/types.ts';
import { paymentDates } from '../money/schedule.ts';

/** How long before an event something has to be done, in days. */
const leads = [{ value: 7, label: '1 week before' }, { value: 3, label: '3 days before' }, { value: 1, label: 'The day before' }, { value: 0, label: 'On the day' }];

/** The next time it happens, or the last if it is over. */
export const nextTime = ({ repeats, event_date, repeats_until }: Pick<HouseEvent, 'repeats' | 'event_date' | 'repeats_until'>, now = today()) =>
  paymentDates({ repeats, starts_on: event_date, ends_on: repeats_until }, now, addDays(event_date > now ? event_date : now, 366))[0] ?? event_date;

/** What there still is time for. */
export const leadsFor = (day: string, now = today()) => leads.filter((l) => l.value <= daysBetween(now, day));

/** Three days before unless someone chose, or as early as it still can be. No limit for something that is over. */
export function limitBefore(day: string, chosen: number | null, now = today()): { due_on: string | null; limit_from: string | null; lead: number | null } {
  const possible = leadsFor(day, now);
  const lead = (possible.find((l) => l.value === chosen) ?? possible.find((l) => l.value <= 3))?.value ?? null;
  return lead === null ? { due_on: null, limit_from: null, lead } : { due_on: addDays(day, -lead), limit_from: now, lead };
}
