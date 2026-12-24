import { run, supabase } from '@/lib/supabase';
import type { MoneyItem, Pot, Relationship, Wish } from '@/lib/types';

export const moneyItems = () =>
  run(supabase.from('money_items').select('id, direction, title, amount, category, repeats, starts_on, ends_on, paid_by').order('title').returns<MoneyItem[]>());
export type MoneyDraft = Omit<MoneyItem, 'id'> & { id?: string };
export const saveMoneyItem = (relationship_id: string, { id, ...values }: MoneyDraft) =>
  run(id ? supabase.from('money_items').update(values).eq('id', id) : supabase.from('money_items').insert({ ...values, relationship_id }));
export const deleteMoneyItem = (id: string) => run(supabase.from('money_items').delete().eq('id', id));

export const moneyPots = () =>
  run(supabase.from('money_pots').select('id, kind, title, balance, monthly, growth, target, target_on, owner_id').order('created_at').returns<Pot[]>());
export type PotDraft = Omit<Pot, 'id'> & { id?: string };
export const savePot = (relationship_id: string, { id, ...values }: PotDraft) =>
  run(id ? supabase.from('money_pots').update(values).eq('id', id) : supabase.from('money_pots').insert({ ...values, relationship_id }));
export const deletePot = (id: string) => run(supabase.from('money_pots').delete().eq('id', id));

export const wishes = () =>
  run(supabase.from('wishes').select('id, title, price, note, for_id, horizon, place, bought_at').is('bought_at', null).order('created_at').returns<Wish[]>());
export type WishDraft = Omit<Wish, 'id' | 'bought_at'> & { id?: string };
export const saveWish = (relationship_id: string, { id, title, price, note, for_id, horizon, place }: WishDraft) => {
  const values = { title, price, note, for_id, horizon, place };
  return run(id ? supabase.from('wishes').update(values).eq('id', id) : supabase.from('wishes').insert({ ...values, relationship_id }));
};
export const deleteWish = (id: string) => run(supabase.from('wishes').delete().eq('id', id));
export const buyWish = (wish: string, { aside, on }: { aside: number; on: string }) => run(supabase.rpc('buy_wish', { wish, aside, aside_on: on }));
export const saveWishBudget = (relationship: string, values: Partial<Pick<Relationship, 'wish_monthly' | 'wish_saved' | 'wish_saved_on'>>) =>
  run(supabase.from('relationships').update(values).eq('id', relationship));

/** Steps of the family checklist that are done. */
export const moneySteps = () => run(supabase.from('money_steps').select('step').returns<{ step: string }[]>());
export const setStep = (relationship_id: string, step: string, done: boolean) =>
  run(done ? supabase.from('money_steps').upsert({ relationship_id, step }) : supabase.from('money_steps').delete().eq('relationship_id', relationship_id).eq('step', step));
