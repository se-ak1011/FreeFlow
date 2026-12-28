import type { Balance } from './now';
import { run, supabase } from '@/lib/supabase';
import type { MoneyItem, Pot, Relationship, SplitBill } from '@/lib/types';
import { myParts } from './split';

/** What comes in and goes out, with someone's part of the house bills they split. */
export async function moneyItems(): Promise<MoneyItem[]> {
  const [items, bills, { data }] = await Promise.all([
    run(supabase.from('money_items').select('id, direction, title, amount, category, repeats, starts_on, ends_on, paid_by, by_hand, paid_until, paid_on').order('title').returns<MoneyItem[]>()),
    splitBills(), supabase.auth.getSession(),
  ]);
  return [...items, ...(data.session ? myParts(bills, data.session.user.id) : [])];
}
/** House bills that housemates split. Nobody else has any. */
export const splitBills = () =>
  run(supabase.from('split_bills').select('id, title, category, amount, repeats, starts_on, ends_on, paid_by, payer_share, created_at, dues:split_dues(due_on, amount, settled_at)').order('title').returns<SplitBill[]>());
export type BillDraft = Omit<SplitBill, 'id' | 'created_at' | 'dues'> & { id?: string };
export const saveBill = (relationship_id: string, { id, ...values }: BillDraft) =>
  run(id ? supabase.from('split_bills').update(values).eq('id', id) : supabase.from('split_bills').insert({ ...values, relationship_id }));
export const deleteBill = (id: string) => run(supabase.from('split_bills').delete().eq('id', id));
/** What came of these times. The amount stays with them, also when the bill changes later. */
export const saveDues = (relationship_id: string, dues: { bill_id: string; due_on: string; amount: number; settled: boolean }[]) =>
  run(supabase.from('split_dues').upsert(dues.map(({ settled, ...due }) => ({ ...due, relationship_id, settled_at: settled ? new Date().toISOString() : null }))));

export type MoneyDraft = Omit<MoneyItem, 'id'> & { id?: string };
export const saveMoneyItem = (relationship_id: string, { id, ...values }: MoneyDraft) =>
  run(id ? supabase.from('money_items').update(values).eq('id', id) : supabase.from('money_items').insert({ ...values, relationship_id }));
/** Pays everything of it up to and including `day`, or takes that back. */
export const savePaid = (id: string, values: Pick<MoneyItem, 'paid_until' | 'paid_on'>) => run(supabase.from('money_items').update(values).eq('id', id).select('id').single());
export const deleteMoneyItem = (id: string) => run(supabase.from('money_items').delete().eq('id', id));

export const moneyPots = () =>
  run(supabase.from('money_pots').select('id, kind, title, balance, monthly, growth, target, target_on, owner_id, horizon').order('created_at').returns<Pot[]>());
export type PotDraft = Omit<Pot, 'id'> & { id?: string };
/** Gives the id, also of a new one. */
export async function savePot(relationship_id: string, { id, ...values }: PotDraft): Promise<string> {
  if (!id) return (await run(supabase.from('money_pots').insert({ ...values, relationship_id }).select('id').single<{ id: string }>())).id;
  await run(supabase.from('money_pots').update(values).eq('id', id));
  return id;
}
/** What goes into targets, and which page they are on. */
export const changePlan = (changes: Pick<Pot, 'id' | 'monthly' | 'horizon'>[]) =>
  Promise.all(changes.map(({ id, monthly, horizon }) => run(supabase.from('money_pots').update({ monthly, horizon }).eq('id', id))));
export const deletePot = (id: string) => run(supabase.from('money_pots').delete().eq('id', id));

/** Steps of the family checklist that are done. */
export const moneySteps = () => run(supabase.from('money_steps').select('step').returns<{ step: string }[]>());
export const setStep = (relationship_id: string, step: string, done: boolean) =>
  run(done ? supabase.from('money_steps').upsert({ relationship_id, step }) : supabase.from('money_steps').delete().eq('relationship_id', relationship_id).eq('step', step));

/** What someone read in the bank account today. */
export const setBalance = (id: string, balance: number, balance_on: string) => run(supabase.from('relationships').update({ balance, balance_on }).eq('id', id));
/** Of the space that is only theirs, for a housemate. */
export const balance = async (): Promise<Balance | null> => {
  const all = await run(supabase.from('relationships').select('kind, balance, balance_on').returns<(Balance & Pick<Relationship, 'kind'>)[]>());
  return all.find((r) => r.kind === 'solo') ?? all[0] ?? null;
};
