import { dayLabel, monthLabel, toDay } from '../../lib/dates.ts';
import { pounds } from '../../lib/money.ts';
import type { MoneyItem, Pot } from '../../lib/types.ts';
import { averageMonth, monthsBetween, targetPlan } from './plans.ts';

/** The same day some months later, or the last day of that month if it is shorter. */
export function monthsLater(day: string, months: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return toDay(new Date(y, m - 1 + months, Math.min(d, new Date(y, m + months, 0).getDate())));
}

/** What an average month leaves after bills, and after what already goes into savings. In whole pounds, never below zero. */
export function leftOver(items: MoneyItem[], pots: Pot[], now: string): number {
  const { incoming, outgoing, saving } = averageMonth(items, now);
  return Math.max(0, Math.floor(incoming - outgoing - Math.max(saving, pots.reduce((all, p) => all + p.monthly, 0))));
}

/** "in about 3 months", "in about 2 weeks". */
export function until(day: string, now: string): string {
  const days = Math.round((Date.parse(day) - Date.parse(now)) / 86_400_000);
  if (days <= 0) return 'now';
  if (days < 14) return days === 1 ? 'tomorrow' : `in ${days} days`;
  if (days < 45) return `in about ${Math.round(days / 7)} weeks`;
  const months = Math.round(days / 30.44);
  if (months < 24) return `in about ${months} months`;
  const years = Math.round(months / 6) / 2;
  return `in about ${Math.floor(years)}${years % 1 ? '½' : ''} years`;
}

/** When a savings target is reached, said in a line. `free`: what an average month leaves, for one that nothing goes into yet. */
export function targetText(pot: Pot, free: number, now: string): string {
  const { share, months, needed } = targetPlan(pot, now);
  if (share >= 1) return 'You’re there!';
  const said = (count: number) => { const day = monthsLater(now, Math.max(1, count)); return `${until(day, now)}, ${monthLabel(day.slice(0, 7))}`; };
  if (pot.target_on && needed && (months === null || months > monthsBetween(now, pot.target_on))) return `${pounds(needed)} a month gets you there by ${dayLabel(pot.target_on)}. Now it’s ${pounds(pot.monthly)}.`;
  if (months !== null) return `At this pace ${said(months)}${pot.target_on ? ', in time' : ''}.`;
  if (pot.monthly) return 'More than a lifetime at this pace.';
  const later = free ? targetPlan({ ...pot, monthly: free }, now).months : null;
  return later === null ? 'Add a monthly amount to see when you’ll get there.' : `With the ${pounds(free)} a month that’s left over: ${said(later)}.`;
}
