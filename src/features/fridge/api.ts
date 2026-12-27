import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import { readFridge } from '@/features/ai/api';
import { meals } from '@/features/meals/api';
import { shoppingLists } from '@/features/home/api';
import { show, useLive } from '@/lib/data';
import { run, supabase } from '@/lib/supabase';
import type { FridgeItem, FridgeReading } from '@/lib/types';
import { changesFrom, known, usualMeals, type Changes, type FridgeDraft } from './fridge';

export const fridge = () => run(supabase.from('fridge_items').select('id, name, picture, place, level, changed_at').order('created_at').order('id').returns<FridgeItem[]>());
export const useFridge = () => useLive(['fridge'], fridge, 15_000);

const now = () => new Date().toISOString();
export const saveFood = (relationship_id: string, { id, ...values }: FridgeDraft) =>
  run(id ? supabase.from('fridge_items').update({ ...values, level_before: null, changed_at: now() }).eq('id', id) : supabase.from('fridge_items').insert({ ...values, relationship_id }));
export const setLevel = (id: string, level: number) => run(supabase.from('fridge_items').update({ level, level_before: null, changed_at: now() }).eq('id', id));
export const showLevel = (id: string, level: number) => show<FridgeItem[]>(['fridge'], (all) => all.map((i) => (i.id === id ? { ...i, level } : i)));
export const removeFoods = (ids: string[]) => run(supabase.from('fridge_items').delete().in('id', ids));

/** Large enough to read a label, and quick to send. It goes to Flow and is kept nowhere. */
async function small(photo: ImagePickerAsset): Promise<string> {
  const longest = 1400;
  const image = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > longest) image.resize(photo.width > photo.height ? { width: longest } : { height: longest });
  const { base64 } = await (await image.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  return (base64 ?? '').replace(/^data:[^,]*,/, '');
}

/** Lets Flow look at photos and brings the fridge up to date with what it saw. */
export async function lookInside(relationship_id: string, photos: ImagePickerAsset[]): Promise<{ reading: FridgeReading; changes: Changes }> {
  const [pictures, items, planned] = await Promise.all([Promise.all(photos.map(small)), fridge(), meals()]);
  const reading = await readFridge({ photos: pictures, known: known(items), meals: usualMeals(planned) });
  const changes = changesFrom(reading, items);
  await Promise.all([
    changes.added.length && run(supabase.from('fridge_items').insert(changes.added.map((a) => ({ ...a, relationship_id })))),
    changes.dropped.length && removeFoods(changes.dropped),
    ...changes.changed.map((c) => setLevel(c.id, c.level)),
  ]);
  return { reading, changes };
}

/** Puts these on the first shopping list, or on a new one. */
export async function shopForFridge(relationship_id: string, names: string[]) {
  const list_id = (await shoppingLists())[0]?.id ?? (await run(supabase.from('shopping_lists').insert({ relationship_id, name: 'Shopping' }).select('id').single<{ id: string }>())).id;
  await run(supabase.from('shopping_items').insert(names.map((name) => ({ relationship_id, list_id, name }))));
}
