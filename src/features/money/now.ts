import { addDays } from '../../lib/dates.ts';
import { parseAmount, sum } from '../../lib/money.ts';
import type { Business, MoneyItem } from '../../lib/types.ts';
import { businessMoney } from '../business/household.ts';
import { paidBetween, toPay } from './by-hand.ts';
import { monthRange, paymentsBetween, type Payment } from './schedule.ts';

export interface Balance { balance: number | null; balance_on: string | null }

/** What comes in and goes out between these days, of the household and its businesses together. */
export function flows(items: MoneyItem[], businesses: Pick<Business, 'business_entries'>[], from: string, to: string) {
  if (from > to) return { incoming: 0, outgoing: 0 };
  const planned = paymentsBetween(items, from, to);
  const work = businessMoney(businesses, from, to);
  const total = (direction: 'in' | 'out') => planned.filter((p) => p.item.direction === direction).map((p) => p.item.amount);
  return { incoming: sum([...total('in'), work.incoming]), outgoing: sum([...total('out'), work.outgoing]) };
}

/**
 * What there is now, and what is still to come this month. Banks pay early in the morning, so what is planned for a day counts as done that day.
 * `current` is what someone last read in their account, with everything planned since then. Null until they fill that in.
 */
export function moneyNow({ balance, balance_on }: Balance, items: MoneyItem[], businesses: Pick<Business, 'business_entries'>[], now: string) {
  const end = monthRange(now.slice(0, 7))[1];
  // What someone pays themselves goes when they do, and until then it is still to come.
  const alone = items.filter((i) => !i.by_hand || i.direction === 'in');
  const add = (flow: ReturnType<typeof flows>, own: Payment[]) => ({ ...flow, outgoing: sum([flow.outgoing, ...own.map((p) => p.item.amount)]) });
  const since = balance_on ? add(flows(alone, businesses, addDays(balance_on, 1), now), paidBetween(items, addDays(balance_on, 1), now)) : null;
  const rest = add(flows(alone, businesses, addDays(now, 1), end), toPay(items, end));
  return { current: balance === null || !since ? null : sum([balance, since.incoming, -since.outgoing]), moved: Boolean(since && (since.incoming || since.outgoing)), ...rest };
}

/** Reads what someone typed as what is in an account, which can be nothing, or less than that. Null when it isn't an amount. */
export function parseBalance(text: string): number | null {
  const clean = text.trim().replace(/^[-–−]\s*/, '');
  if (/^£?\s*0*([.,]0{1,2})?$/.test(clean)) return /0/.test(clean) ? 0 : null;
  const amount = parseAmount(clean);
  return amount === null ? null : clean === text.trim() ? amount : -amount;
}
