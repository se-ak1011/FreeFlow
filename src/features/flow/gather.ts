import { useQuery } from '@tanstack/react-query';
import { activities } from '@/features/busy/api';
import { businesses } from '@/features/business/api';
import { routine, wants } from '@/features/day/api';
import { mornings } from '@/features/day/use-morning';
import { energyDays } from '@/features/energy/api';
import { completedTasks, deleteEvent, deleteNote, deleteTask, eventsBetween, householdNotes, openTasks, shoppingLists } from '@/features/home/api';
import { balances, children, jobs, wishes } from '@/features/kids/api';
import { journalEntries, reflections } from '@/features/me/api';
import { fridge } from '@/features/fridge/api';
import { ownMoney } from '@/features/business/household';
import { balance, moneyItems, moneyPots, splitBills } from '@/features/money/api';
import { meals } from '@/features/meals/api';
import { quickNotes } from '@/features/notes/api';
import { abouts } from '@/features/profile/api';
import { checkIns, goals, suggestions } from '@/features/us/api';
import { addDays, today } from '@/lib/dates';
import { run, supabase } from '@/lib/supabase';
import type { FlowMemory } from '@/lib/types';
import type { Look, Seen } from './about';
import type { Step } from './steps';

/** Loads what Flow may look at, at the moment someone asks. Nothing else is loaded but what they asked Flow to remember. */
export async function gather(on: Look[], me: string, usesEnergy: boolean, /** The space two housemates share. */ flat: string | null): Promise<Seen> {
  const seen: Seen = {};
  const now = today();
  await Promise.all([
    memories().then((all) => { seen.memory = all; }),
    on.includes('home') && Promise.all([openTasks(), shoppingLists(), householdNotes(), eventsBetween(addDays(now, -7), addDays(now, 120)), routine(), completedTasks(), meals(), activities(), fridge(), mornings()])
      .then(([tasks, lists, notes, events, items, all, eaten, busy, food, up]) => { seen.home = { tasks, finished: all.filter((t) => t.completed_at! >= addDays(now, -14)), lists, notes, events, routine: items, meals: eaten, busy, fridge: food, mornings: up }; }),
    on.includes('us') && Promise.all([goals(), checkIns(), suggestions(), abouts()]).then(([list, last, ideas, who]) => { seen.us = { abouts: who, goals: list, checkIns: last, suggestions: ideas }; }),
    on.includes('money') && Promise.all([moneyItems(), moneyPots(), businesses(), balance(), splitBills()]).then(([items, pots, list, account, split]) => { seen.money = { items, pots, businesses: ownMoney(list, flat), account, split }; }),
    on.includes('business') && businesses().then((list) => { seen.business = { businesses: list, me }; }),
    on.includes('kids') && Promise.all([children(), jobs(), wishes(), wants(), balances()])
      .then(([kids, work, wished, wanted, points]) => { seen.kids = { children: kids, jobs: work, wishes: wished, wants: wanted, balances: points }; }),
    on.includes('me') && Promise.all([journalEntries(), reflections(), quickNotes(), usesEnergy ? energyDays() : []])
      .then(([journal, felt, notes, days]) => { seen.me = { journal, reflections: felt, notes, energy: days.find((d) => d.day === now) ?? null }; }),
  ]);
  return seen;
}

export const memories = () => run(supabase.from('flow_memory').select('id, body, created_at').order('created_at').limit(200).returns<FlowMemory[]>());
export const useMemories = () => useQuery({ queryKey: ['flow-memory'], queryFn: memories });
export const forget = (id: string) => run(supabase.from('flow_memory').delete().eq('id', id));

const insert = async (table: string, values: object) => (await run(supabase.from(table).insert(values).select('id').single<{ id: string }>())).id;
const update = (table: string, id: string, values: object) => run(supabase.from(table).update(values).eq('id', id).select('id').single());

/** Does one thing, and gives it back as it is then. */
export async function doStep(step: Step, relationship_id: string): Promise<Step> {
  const { does, kind, table, id, values, inside } = step;
  const fill = async (task_id: string) => inside && { inside: { ...inside, made: (await run(supabase.from('task_steps').insert(inside.titles.map((title, i) => ({ task_id, relationship_id, title, place: inside.from + i }))).select('id').returns<{ id: string }[]>())).map((r) => r.id) } };
  // One more task in a to-do that is there already.
  if (does === 'add' && kind === 'step') return { ...step, state: 'done', ...await fill(id!) };
  if (does === 'add') {
    const list = kind === 'shopping' && !values.list_id ? { list_id: (await shoppingLists())[0]?.id ?? await insert('shopping_lists', { relationship_id, name: 'Shopping' }) } : {};
    const made = await insert(table, { ...values, ...list });
    return { ...step, state: 'done', made, ...await fill(made) };
  }
  if (does !== 'remove') {
    if (Object.keys(values).length) await update(table, id!, values);
    return { ...step, state: 'done', ...await fill(id!) };
  }
  if (kind === 'task') await deleteTask(id!);
  else if (kind === 'event') await deleteEvent(id!);
  else if (kind === 'reminder') await deleteNote(id!);
  else await run(supabase.from(table).delete().eq('id', id!));
  return { ...step, state: 'done' };
}
/** Makes it as it was. What was deleted comes back as a new row. */
export async function undoStep(step: Step): Promise<Step> {
  const { does, table, id, before, made, inside } = step;
  const open: Partial<Step> = { state: 'open', made: undefined, ...(inside && { inside: { ...inside, made: undefined } }) };
  // What is inside a new to-do goes with it.
  if (inside?.made && !made) await run(supabase.from('task_steps').delete().in('id', inside.made));
  if (does === 'add' && !made) return { ...step, ...open };
  if (does === 'add') await run(supabase.from(table).delete().eq('id', made!));
  else if (does === 'remove') return { ...step, id: await insert(table, before!), state: 'open' };
  else if (Object.keys(before!).length) await update(table, id!, before!);
  return { ...step, ...open };
}
/** Something that was deleted for good, or not done, can't be undone. */
export const canUndo = (step: Step) => step.state === 'done' && (step.does !== 'remove' || Boolean(step.before));
