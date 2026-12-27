import type { Balance } from './now';
import { run, supabase } from '@/lib/supabase';
import type { MoneyItem, Pot } from '@/lib/types';

export const moneyItems = () =>
  run(supabase.from('money_items').select('id, direction, title, amount, category, repeats, starts_on, ends_on, paid_by').order('title').returns<MoneyItem[]>());
export type MoneyDraft = Omit<MoneyItem, 'id'> & { id?: string };
export const saveMoneyItem = (relationship_id: string, { id, ...values }: MoneyDraft) =>
  run(id ? supabase.from('money_items').update(values).eq('id', id) : supabase.from('money_items').insert({ ...values, relationship_id }));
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
export const balance = async () => { const { data, error } = await supabase.from('relationships').select('balance, balance_on').maybeSingle<Balance>(); if (error) throw error; return data; };
