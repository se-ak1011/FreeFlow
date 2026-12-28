import { addDays } from '../../lib/dates.ts';
import type { MoneyItem } from '../../lib/types.ts';
import { paymentDates, type Payment } from './schedule.ts';

const byHand = (items: MoneyItem[]) => items.filter((i) => i.by_hand && i.direction === 'out');
/** What someone still has to pay themselves, up to and including `to`, the oldest first. */
export const toPay = (items: MoneyItem[], to: string): Payment[] =>
  byHand(items).flatMap((item) => paymentDates(item, item.paid_until ? addDays(item.paid_until, 1) : item.starts_on, to).map((day) => ({ item, day }))).sort((a, b) => a.day.localeCompare(b.day));
/** What someone paid themselves between these days. The last one left the account when they said so, which can be before or after it was due. */
export const paidBetween = (items: MoneyItem[], from: string, to: string): Payment[] => byHand(items).flatMap((item) => {
  if (!item.paid_until) return [];
  const days = paymentDates(item, item.starts_on, item.paid_until);
  return days.map((day, i) => ({ item, day: i === days.length - 1 && item.paid_on ? item.paid_on : day })).filter((p) => p.day >= from && p.day <= to);
});

/** What to remember when someone says a bill isn't paid by itself. One that began earlier doesn't owe everything since. */
export const startByHand = (item: Pick<MoneyItem, 'repeats' | 'starts_on'>, now: string) => ({ by_hand: true, paid_until: item.repeats !== 'once' && item.starts_on < now ? addDays(now, -1) : null, paid_on: null });
/** The last one paid is open again. */
export function notPaid(item: MoneyItem) {
  const last = item.paid_until && paymentDates(item, item.starts_on, item.paid_until).at(-1);
  return { paid_until: last ? addDays(last, -1) : null, paid_on: null };
}
