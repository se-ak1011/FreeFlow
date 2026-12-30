import { shoppingLists } from '@/features/home/api';
import { show, useLive } from '@/lib/data';
import { run, supabase } from '@/lib/supabase';
import type { FridgeItem } from '@/lib/types';
import type { FridgeDraft } from './fridge';
import type { Settling } from './kitchen';

export const fridge = () => run(supabase.from('fridge_items').select('id, name, picture, place, level, changed_at, pack, staple').order('created_at').order('id').returns<FridgeItem[]>());
export const useFridge = () => useLive(['fridge'], fridge, 15_000);

const now = () => new Date().toISOString();
export const saveFood = (relationship_id: string, { id, ...values }: FridgeDraft) =>
  run(id ? supabase.from('fridge_items').update({ ...values, level_before: null, changed_at: now() }).eq('id', id) : supabase.from('fridge_items').insert({ ...values, relationship_id }));
export const setLevel = (id: string, level: number) => run(supabase.from('fridge_items').update({ level, level_before: null, changed_at: now() }).eq('id', id));
export const showLevel = (id: string, level: number) => show<FridgeItem[]>(['fridge'], (all) => all.map((i) => (i.id === id ? { ...i, level } : i)));
export const removeFoods = (ids: string[]) => run(supabase.from('fridge_items').delete().in('id', ids));

/** What someone said they have, all at once. */
export async function fillKitchen(relationship_id: string, { added, changed, removed }: { added: FridgeDraft[]; changed: (Pick<FridgeItem, 'id' | 'level' | 'pack'>)[]; removed: string[] }) {
  await Promise.all([
    added.length && run(supabase.from('fridge_items').insert(added.map((a) => ({ ...a, staple: true, relationship_id })))),
    removed.length && removeFoods(removed),
    ...changed.map(({ id, ...values }) => run(supabase.from('fridge_items').update({ ...values, staple: true, level_before: null, changed_at: now() }).eq('id', id))),
  ]);
}
export const settleKitchen = (settling: Settling) => run(supabase.rpc('settle_kitchen', settling));

/** Puts these on the first shopping list, or on a new one. */
export async function shopForFridge(relationship_id: string, names: string[]) {
  const list_id = (await shoppingLists())[0]?.id ?? (await run(supabase.from('shopping_lists').insert({ relationship_id, name: 'Shopping' }).select('id').single<{ id: string }>())).id;
  await run(supabase.from('shopping_items').insert(names.map((name) => ({ relationship_id, list_id, name }))));
}
