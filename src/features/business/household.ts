import { sum } from '../../lib/money.ts';
import type { Business } from '../../lib/types.ts';
import { setAside } from './tax.ts';

/** The businesses whose money is someone's own. One that housemates run together keeps its money to itself. `flat`: the space they share. */
export const ownMoney = <B extends Pick<Business, 'relationship_id'>>(list: B[], flat: string | null): B[] => list.filter((b) => !flat || b.relationship_id !== flat);

/** What all businesses together brought in and cost between these days, and how much of it is for the tax. */
export function businessMoney(list: Pick<Business, 'business_entries'>[], from: string, to: string) {
  const entries = list.flatMap((b) => b.business_entries).filter((e) => e.happened_on >= from && e.happened_on <= to);
  const earned = entries.filter((e) => e.direction === 'in' && e.paid);
  return {
    incoming: sum(earned.map((e) => e.amount)), outgoing: sum(entries.filter((e) => e.direction === 'out').map((e) => e.amount)),
    tax: sum(earned.map((e) => setAside(e.amount, e.tax_rate))),
  };
}
