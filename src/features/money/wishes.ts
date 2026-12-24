import { toDay } from '../../lib/dates.ts';
import type { Horizon, MoneyItem, Pot, Wish } from '../../lib/types.ts';
import { averageMonth, monthsBetween } from './plans.ts';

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

export interface Budget { monthly: number; aside: number; on: string }
/** What has been put aside by now, counted from the day it was last filled in. */
export function putAside(saved: number, savedOn: string | null, monthly: number, now: string): Budget {
  if (!savedOn) return { monthly, aside: saved, on: now };
  const months = monthsBetween(savedOn, now);
  return { monthly, aside: Math.round((saved + months * monthly) * 100) / 100, on: monthsLater(savedOn, months) };
}

/** When there is enough for an amount: today, or the day of the month it comes together. Null if that takes over sixty years. */
export function readyOn(amount: number, { monthly, aside, on }: Budget, now: string): string | null {
  if (aside >= amount) return now;
  const months = monthly ? Math.ceil((amount - aside) / monthly) : Infinity;
  return months <= 720 ? monthsLater(on, months) : null;
}

export interface Planned { wish: Wish; /** In this order. */ day: string | null; /** If it came before all the others. */ first: string | null; /** Of its price, already there. */ share: number }
const order: Horizon[] = ['present', 'future', 'generations'];
/** Goes down the list, first what is for now, then for later: each thing waits for the ones above it. */
export function planWishes(wishes: Wish[], budget: Budget, now: string): Planned[] {
  let before = 0;
  return [...wishes].sort((a, b) => order.indexOf(a.horizon) - order.indexOf(b.horizon) || a.place - b.place).map((wish) => {
    const share = Math.min(1, Math.max(0, (budget.aside - before) / wish.price));
    before = Math.round((before + wish.price) * 100) / 100;
    return { wish, day: readyOn(before, budget, now), first: readyOn(wish.price, budget, now), share };
  });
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
