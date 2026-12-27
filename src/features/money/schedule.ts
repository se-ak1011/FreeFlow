import { addDays, daysBetween, fromDay, toDay } from '../../lib/dates.ts';
import type { MoneyItem } from '../../lib/types.ts';

const monthsApart = { monthly: 1, quarterly: 3, yearly: 12 };

/** Every date from `from` up to and including `to` on which this is paid. A payment on the 31st moves to the last day of shorter months. */
export function paymentDates(item: Pick<MoneyItem, 'repeats' | 'starts_on' | 'ends_on' | 'skips'>, from: string, to: string): string[] {
  const { skips, ...every } = item;
  if (skips?.length) return paymentDates(every, from, to).filter((day) => !skips.includes(day));
  const last = item.ends_on && item.ends_on < to ? item.ends_on : to;
  const inRange = (day: string) => day >= from && day >= item.starts_on && day <= last;
  if (item.repeats === 'once') return [item.starts_on].filter(inRange);
  const days: string[] = [];
  if (item.repeats === 'weekly') {
    const skip = Math.max(0, Math.ceil(daysBetween(item.starts_on, from) / 7));
    for (let day = addDays(item.starts_on, skip * 7); day <= last; day = addDays(day, 7)) days.push(day);
    return days;
  }
  const start = fromDay(item.starts_on);
  const target = fromDay(from);
  const step = monthsApart[item.repeats];
  const between = (target.getFullYear() - start.getFullYear()) * 12 + target.getMonth() - start.getMonth();
  for (let months = Math.max(0, Math.floor(between / step) * step); ; months += step) {
    const lastOfMonth = new Date(start.getFullYear(), start.getMonth() + months + 1, 0);
    const day = toDay(new Date(lastOfMonth.getFullYear(), lastOfMonth.getMonth(), Math.min(start.getDate(), lastOfMonth.getDate())));
    if (day > last) return days;
    if (inRange(day)) days.push(day);
  }
}

export interface Payment { item: MoneyItem; day: string }

/** All payments in a period, earliest first. */
export const paymentsBetween = (items: MoneyItem[], from: string, to: string): Payment[] =>
  items.flatMap((item) => paymentDates(item, from, to).map((day) => ({ item, day }))).sort((a, b) => a.day.localeCompare(b.day));

export const monthRange = (month: string): [string, string] => {
  const first = fromDay(`${month}-01`);
  return [`${month}-01`, toDay(new Date(first.getFullYear(), first.getMonth() + 1, 0))];
};
