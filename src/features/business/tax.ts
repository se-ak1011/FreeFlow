import { daysBetween, fromDay, today } from '../../lib/dates.ts';
import { sum } from '../../lib/money.ts';
import type { BusinessEntry } from '../../lib/types.ts';

/** The UK tax year (6 April to 5 April) that a day falls in. */
export function taxYear(day = today()): { from: string; to: string; label: string } {
  const year = fromDay(day).getFullYear();
  const start = day >= `${year}-04-06` ? year : year - 1;
  return { from: `${start}-04-06`, to: `${start + 1}-04-05`, label: `${start}/${String(start + 1).slice(2)}` };
}

/** What to put aside for tax from one payment. */
export const setAside = (amount: number, rate: number) => Math.round(amount * rate) / 100;
/** The part of an expense that was for the business. */
export const claimable = (entry: Pick<BusinessEntry, 'amount' | 'business_share'>) => Math.round(entry.amount * entry.business_share) / 100;

/** The tax pot for the tax year that `now` is in. Income counts once it has been paid. */
export function taxPot(entries: BusinessEntry[], rate: number, now = today()) {
  const year = taxYear(now);
  const current = entries.filter((e) => e.happened_on >= year.from && e.happened_on <= year.to);
  const earned = current.filter((e) => e.direction === 'in' && e.paid);
  const income = sum(earned.map((e) => e.amount));
  const expenses = sum(current.filter((e) => e.direction === 'out').map(claimable));
  const profit = Math.max(0, sum([income, -expenses]));
  // At least a month, so one early payment doesn't predict a fortune.
  const pace = 365 / Math.max(30, daysBetween(year.from, now) + 1);
  return {
    year,
    income,
    expenses,
    profit,
    pot: sum(earned.map((e) => setAside(e.amount, e.tax_rate))),
    waiting: sum(current.filter((e) => e.direction === 'in' && !e.paid).map((e) => e.amount)),
    estimate: setAside(profit, rate),
    yearIncome: Math.round(income * pace),
    yearTax: Math.round(setAside(profit * pace, rate)),
    toReview: current.filter((e) => e.needs_review).length,
  };
}
