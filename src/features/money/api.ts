import { run, supabase } from '@/lib/supabase';
import type { MoneyItem } from '@/lib/types';

export const moneyItems = () =>
  run(supabase.from('money_items').select('id, direction, title, amount, category, repeats, starts_on, ends_on, paid_by').order('title').returns<MoneyItem[]>());
export type MoneyDraft = Omit<MoneyItem, 'id'> & { id?: string };
export const saveMoneyItem = (relationship_id: string, { id, ...values }: MoneyDraft) =>
  run(id ? supabase.from('money_items').update(values).eq('id', id) : supabase.from('money_items').insert({ ...values, relationship_id }));
export const deleteMoneyItem = (id: string) => run(supabase.from('money_items').delete().eq('id', id));
