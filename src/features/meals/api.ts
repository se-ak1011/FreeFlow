import { shoppingLists } from '@/features/home/api';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { run, supabase } from '@/lib/supabase';
import type { Meal } from '@/lib/types';
import type { Needed } from './plan';

/** The last months too, to choose from what you had before. */
export const meals = () => run(supabase.from('meals').select('id, day, meal, title, ingredients, notes, easy, shopped, used, cook_id').gte('day', addDays(today(), -120)).order('day').order('created_at').returns<Meal[]>());
export const useMeals = () => useLive(['meals'], meals, 15_000);
export type MealDraft = Omit<Meal, 'id'> & { id?: string };
export const saveMeal = (relationship_id: string, { id, ...values }: MealDraft) =>
  run(id ? supabase.from('meals').update(values).eq('id', id) : supabase.from('meals').insert({ ...values, relationship_id }));
export const deleteMeal = (id: string) => run(supabase.from('meals').delete().eq('id', id));

/** Puts what is needed on a list, or on a first one, and remembers which meals that was for. */
export async function shopFor(relationship_id: string, list: string | null, items: Needed[], ids: string[]) {
  if (items.length) {
    const list_id = list ?? (await shoppingLists())[0]?.id ?? (await run(supabase.from('shopping_lists').insert({ relationship_id, name: 'Shopping' }).select('id').single<{ id: string }>())).id;
    await run(supabase.from('shopping_items').insert(items.map((i) => ({ relationship_id, list_id, name: i.name, quantity: i.for.length > 1 ? `for ${i.for.length} meals` : '' }))));
  }
  await run(supabase.from('meals').update({ shopped: true }).in('id', ids));
}
