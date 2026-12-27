import { addDays } from '../../lib/dates.ts';
import type { MoneyItem, SplitBill } from '../../lib/types.ts';
import { paymentDates } from './schedule.ts';

const pence = (amount: number) => Math.round(amount * 100);

/** What each pays of an amount, in pounds. Together that is always the whole. */
export function partsOf(bill: Pick<SplitBill, 'payer_share'>, amount: number): { payer: number; other: number } {
  const other = Math.round((pence(amount) * (100 - bill.payer_share)) / 100);
  return { payer: (pence(amount) - other) / 100, other: other / 100 };
}

/** One time that a bill comes. `due` is what the one who didn't pay it gives back. */
export interface Due { bill: SplitBill; day: string; amount: number; due: number; settled: boolean }

export const duesOf = (bill: SplitBill, from: string, to: string): Due[] => paymentDates(bill, from, to).map((day) => {
  const known = bill.dues.find((d) => d.due_on === day);
  const amount = known?.amount ?? bill.amount;
  return { bill, day, amount, due: partsOf(bill, amount).other, settled: Boolean(known?.settled_at) };
});

/** From when a bill counts between them. Someone who fills in a rent that began years ago doesn't owe years of it. */
export const countsFrom = (bill: SplitBill) => { const lately = addDays(bill.created_at.slice(0, 10), -31); return bill.starts_on > lately ? bill.starts_on : lately; };

/** What has come and wasn't paid back yet, the oldest first. */
export const openDues = (bills: SplitBill[], now: string): Due[] =>
  bills.flatMap((b) => duesOf(b, countsFrom(b), now).filter((d) => !d.settled && d.due > 0)).sort((a, b) => a.day.localeCompare(b.day) || a.bill.title.localeCompare(b.bill.title));

/** What is open between the two: above zero is for me, below zero is what I owe. */
export const between = (dues: Due[], me: string): number => dues.reduce((sum, d) => sum + (d.bill.paid_by === me ? 1 : -1) * pence(d.due), 0) / 100;

/** My part of each bill, as something that goes out of my own money. A time that was different stands on its own. */
export function myParts(bills: SplitBill[], me: string): MoneyItem[] {
  return bills.flatMap((bill) => {
    const mine = (amount: number) => partsOf(bill, amount)[bill.paid_by === me ? 'payer' : 'other'];
    const part = (id: string, amount: number, rest: Pick<MoneyItem, 'repeats' | 'starts_on' | 'ends_on' | 'skips'>): MoneyItem =>
      ({ id, split: bill.id, direction: 'out', title: bill.title, amount: mine(amount), category: bill.category, paid_by: null, ...rest });
    const other = bill.dues.filter((d) => d.amount !== null && d.amount !== bill.amount && paymentDates(bill, d.due_on, d.due_on).length);
    return [
      part(`split:${bill.id}`, bill.amount, { repeats: bill.repeats, starts_on: bill.starts_on, ends_on: bill.ends_on, skips: other.map((d) => d.due_on) }),
      ...other.map((d) => part(`split:${bill.id}:${d.due_on}`, d.amount!, { repeats: 'once', starts_on: d.due_on, ends_on: null })),
    ].filter((i) => i.amount > 0);
  });
}
