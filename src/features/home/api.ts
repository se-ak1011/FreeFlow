import { run, supabase } from '@/lib/supabase';
import type { EventTag, HouseEvent, HouseholdNote, ShoppingList, Task } from '@/lib/types';

export type Draft<T> = Omit<T, 'id'> & { id?: string };

/** Creates or updates a shared row. */
const save = (table: string, relationship_id: string, { id, ...values }: { id?: string } & object) =>
  id ? run(supabase.from(table).update(values).eq('id', id)) : run(supabase.from(table).insert({ ...values, relationship_id }));
const remove = (table: string) => (id: string) => run(supabase.from(table).delete().eq('id', id));
const now = () => new Date().toISOString();

const taskFields = 'id, title, description, assigned_to, due_on, completed_at';
/** Open tasks, soonest deadline first. */
export const openTasks = () =>
  run(supabase.from('tasks').select(taskFields).is('completed_at', null)
    .order('due_on', { nullsFirst: false }).order('created_at').returns<Task[]>());
export const completedTasks = () =>
  run(supabase.from('tasks').select(taskFields).not('completed_at', 'is', null)
    .order('completed_at', { ascending: false }).limit(50).returns<Task[]>());
export const saveTask = (rel: string, task: Draft<Omit<Task, 'completed_at'>>) => save('tasks', rel, task);
export const setTaskDone = (id: string, done: boolean) =>
  run(supabase.from('tasks').update({ completed_at: done ? now() : null }).eq('id', id));
export const deleteTask = remove('tasks');

const listFields = 'id, name, shopping_items(id, list_id, name, quantity, purchased_at)';
export const shoppingLists = () =>
  run(supabase.from('shopping_lists').select(listFields).order('created_at')
    .order('created_at', { referencedTable: 'shopping_items' }).returns<ShoppingList[]>());
export const saveList = (rel: string, list: { id?: string; name: string }) => save('shopping_lists', rel, list);
/** Starts a first list with its first item. */
export async function saveListWithItem(relationship_id: string, list: string, name: string) {
  const { id } = await run(supabase.from('shopping_lists').insert({ relationship_id, name: list }).select('id').single<{ id: string }>());
  return saveItem(relationship_id, { list_id: id, name, quantity: '' });
}
export const deleteList = remove('shopping_lists');
export const saveItem = (rel: string, item: { id?: string; list_id: string; name: string; quantity: string }) =>
  save('shopping_items', rel, item);
export const setPurchased = (id: string, purchased: boolean) =>
  run(supabase.from('shopping_items').update({ purchased_at: purchased ? now() : null }).eq('id', id));
export const deleteItem = remove('shopping_items');
export const clearPurchased = (listId: string) =>
  run(supabase.from('shopping_items').delete().eq('list_id', listId).not('purchased_at', 'is', null));

/** Everything that may touch these days, repeating events included. The calendar works out on which days they fall. */
export const eventsBetween = (from: string, to: string) =>
  run(supabase.from('events').select('id, title, description, event_date, start_time, end_time, assigned_to, tag_id, end_date, repeats, repeats_until')
    .lte('event_date', to).or(`repeats.neq.once,event_date.gte.${from},end_date.gte.${from}`)
    .order('event_date').returns<HouseEvent[]>());
export const saveEvent = (rel: string, event: Draft<HouseEvent>) => save('events', rel, event);
export const deleteEvent = remove('events');
export const eventTags = () => run(supabase.from('event_tags').select('id, name, color').order('created_at').returns<EventTag[]>());
export const addTag = (relationship_id: string, name: string, color: string) =>
  run(supabase.from('event_tags').insert({ relationship_id, name, color }).select('id, name, color').single<EventTag>());
export const updateTag = ({ id, ...values }: EventTag) => run(supabase.from('event_tags').update(values).eq('id', id));
export const deleteTag = remove('event_tags');

export const householdNotes = () =>
  run(supabase.from('household_notes').select('id, kind, title, body, remind_on, done_at')
    .order('remind_on', { nullsFirst: false }).order('updated_at', { ascending: false }).returns<HouseholdNote[]>());
export const saveNote = (rel: string, note: Draft<Omit<HouseholdNote, 'done_at'>>) => save('household_notes', rel, note);
export const setReminderDone = (id: string, done: boolean) =>
  run(supabase.from('household_notes').update({ done_at: done ? now() : null }).eq('id', id));
export const deleteNote = remove('household_notes');
