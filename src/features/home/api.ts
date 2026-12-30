import { addDays, today } from '@/lib/dates';
import { show } from '@/lib/data';
import { removeWithVoice } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { Urgency } from '@/theme';
import type { EventTag, HouseEvent, HouseholdNote, Outcome, ShoppingList, Task, TaskStep } from '@/lib/types';
import { changesTo, type StepDraft } from './inside';
import { tidyRewards } from './rewards';

export type Draft<T> = Omit<T, 'id' | 'created_by' | 'created_at'> & { id?: string };

/** Creates or updates a shared row. */
const save = (table: string, relationship_id: string, { id, relationship_id: _where, ...values }: { id?: string; relationship_id?: string } & object) =>
  id ? run(supabase.from(table).update(values).eq('id', id)) : run(supabase.from(table).insert({ ...values, relationship_id }));
/** The same, and gives its id. */
const saveAs = async (table: string, relationship_id: string, { id, ...values }: { id?: string } & object) => {
  if (!id) return (await run(supabase.from(table).insert({ ...values, relationship_id }).select('id').single<{ id: string }>())).id;
  await save(table, relationship_id, { id, ...values });
  return id;
};
const remove = (table: string) => (id: string) => run(supabase.from(table).delete().eq('id', id));
const now = () => new Date().toISOString();

const taskFields = 'id, relationship_id, title, description, assigned_to, private_to, due_on, limit_from, let_go, serious, start_urgency, completed_at, created_by, created_at, voice_path, completed_by, outcome, outcome_at, urgency, outcome_voice_path, event_id, event:events(title), steps:task_steps(id, title, place, done_at)';
/** Open tasks, soonest deadline first. Without those that were only for a day that is over. */
export const openTasks = () =>
  run(supabase.from('tasks').select(taskFields).is('completed_at', null).or(`let_go.eq.false,due_on.is.null,due_on.gte.${today()}`)
    .order('due_on', { nullsFirst: false }).order('created_at').returns<Task[]>());
export const completedTasks = () =>
  run(supabase.from('tasks').select(taskFields).not('completed_at', 'is', null)
    .order('completed_at', { ascending: false }).limit(50).returns<Task[]>());
/** What has to be done for an event, or was. */
export const eventTasks = (event_id: string) =>
  run(supabase.from('tasks').select(taskFields).eq('event_id', event_id).order('due_on', { nullsFirst: false }).order('created_at').returns<Task[]>());
export const saveEventTasks = (relationship_id: string, event_id: string, titles: string[], values: Pick<Task, 'due_on' | 'limit_from' | 'assigned_to'>) =>
  run(supabase.from('tasks').insert(titles.map((title) => ({ ...values, title, event_id, relationship_id }))));
export type TaskDraft = Draft<Omit<Task, 'event_id' | 'event' | 'completed_at' | 'outcome_at' | 'steps' | keyof Outcome>> & { steps?: TaskStep[] };
export const saveTask = (rel: string, task: Omit<TaskDraft, 'steps'>) => saveAs('tasks', rel, task);
/** Another day for a to-do, or any day after today. It stays away until then. If someone had put it off for that day, it is back. */
export const moveTask = (id: string, due_on: string | null, deadline = false) => moveOn('tasks', id, due_on, deadline);
/** Keeps a to-do or something of the routine to one person, or shares it with both again. */
export const keepTo = (kind: 'task' | 'routine', id: string, me: string | null) => run(kind === 'task'
  ? supabase.from('tasks').update({ private_to: me, ...(me && { assigned_to: me }) }).eq('id', id)
  : supabase.from('routine_items').update({ private_to: me }).eq('id', id));
/** Another colour. */
export const colourTask = (table: 'tasks' | 'business_tasks', id: string, start_urgency: Urgency) => run(supabase.from(table).update({ start_urgency }).eq('id', id));
/** `deadline`: that is the last day for it, not the day to do it. */
export async function moveOn(table: 'tasks' | 'business_tasks', id: string, due_on: string | null, deadline = false) {
  await run(supabase.from(table).update({ due_on, limit_from: deadline ? due_on && today() : due_on ?? addDays(today(), 1) }).eq('id', id));
  // It isn't on another day any more, whatever someone had chosen there. A deadline stays where it was put.
  const marks = supabase.from('day_marks').update({ state: null, at: null }).eq('item_id', id);
  if (!deadline) await run(marks.gte('day', today()));
}
/** The tasks inside a to-do, as they were written. */
export async function saveSteps(relationship_id: string, task_id: string, before: TaskStep[], after: StepDraft[]) {
  const { removed, renamed, added } = changesTo(before, after);
  await Promise.all([
    removed.length && run(supabase.from('task_steps').delete().in('id', removed)),
    added.length && run(supabase.from('task_steps').insert(added.map((s) => ({ ...s, task_id, relationship_id })))),
    ...renamed.map(({ id, title }) => run(supabase.from('task_steps').update({ title }).eq('id', id))),
  ]);
}
export const setStepDone = (id: string, done: boolean) => run(supabase.from('task_steps').update({ done_at: done ? now() : null }).eq('id', id));
/** On every page at once. */
export const showStep = (id: string, done: boolean) => show<Task[]>(['tasks', 'open'], (tasks) => tasks.map((t) => ({ ...t, steps: t.steps.map((s) => (s.id === id ? { ...s, done_at: done ? now() : null } : s)) })));
export const finishTask = (id: string, outcome: Outcome) => run(supabase.from('tasks').update({ ...outcome, completed_at: now(), outcome_at: now() }).eq('id', id));
export const saveOutcome = (id: string, outcome: Outcome) => run(supabase.from('tasks').update({ ...outcome, outcome_at: now() }).eq('id', id));
export const reopenTask = (id: string) => run(supabase.from('tasks').update({ completed_at: null, outcome_at: null }).eq('id', id));
export async function deleteTask(id: string) {
  await removeWithVoice('tasks', id, 'voice_path, outcome_voice_path');
  await tidyRewards().catch(() => {});
}

const listFields = 'id, name, shopping_items(id, list_id, name, quantity, purchased_at, why)';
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
/** On every page at once. */
export const showPurchased = (id: string, purchased: boolean) => show<ShoppingList[]>(['shopping'], (lists) => lists.map((l) => ({
  ...l, shopping_items: l.shopping_items.map((i) => (i.id === id ? { ...i, purchased_at: purchased ? now() : null } : i)),
})));
export const setPurchased = (id: string, purchased: boolean) =>
  run(supabase.from('shopping_items').update({ purchased_at: purchased ? now() : null }).eq('id', id));
export const deleteItem = remove('shopping_items');
export const clearPurchased = (listId: string) =>
  run(supabase.from('shopping_items').delete().eq('list_id', listId).not('purchased_at', 'is', null));

/** Everything that may touch these days, repeating events included. The calendar works out on which days they fall. */
export const eventsBetween = (from: string, to: string) =>
  run(supabase.from('events').select('id, relationship_id, title, description, event_date, start_time, end_time, assigned_to, tag_id, end_date, repeats, repeats_until, place, voice_path, created_by, created_at')
    .lte('event_date', to).or(`repeats.neq.once,event_date.gte.${from},end_date.gte.${from}`)
    .order('event_date').returns<HouseEvent[]>());
export const saveEvent = (rel: string, event: Draft<HouseEvent>) => saveAs('events', rel, event);
export const deleteEvent = (id: string) => removeWithVoice('events', id);
export const eventTags = () => run(supabase.from('event_tags').select('id, relationship_id, name, color').order('created_at').returns<EventTag[]>());
export const addTag = (relationship_id: string, name: string, color: string) =>
  run(supabase.from('event_tags').insert({ relationship_id, name, color }).select('id, relationship_id, name, color').single<EventTag>());
export const updateTag = ({ id, ...values }: EventTag) => run(supabase.from('event_tags').update(values).eq('id', id));
export const deleteTag = remove('event_tags');

export const householdNotes = () =>
  run(supabase.from('household_notes').select('id, kind, title, body, remind_on, done_at, voice_path, created_by, created_at')
    .order('remind_on', { nullsFirst: false }).order('updated_at', { ascending: false }).returns<HouseholdNote[]>());
export const saveNote = (rel: string, note: Draft<Omit<HouseholdNote, 'done_at'>>) => save('household_notes', rel, note);
export const setReminderDone = (id: string, done: boolean) =>
  run(supabase.from('household_notes').update({ done_at: done ? now() : null }).eq('id', id));
export const deleteNote = (id: string) => removeWithVoice('household_notes', id);
