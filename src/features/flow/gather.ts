import { businesses } from '@/features/business/api';
import { routine, wants } from '@/features/day/api';
import { energyDays } from '@/features/energy/api';
import { eventsBetween, householdNotes, openTasks, saveEvent, saveItem, saveListWithItem, saveNote, saveTask, shoppingLists } from '@/features/home/api';
import { newTask } from '@/features/home/parts';
import { newEvent } from '@/features/calendar/sheets';
import { balances, children, jobs, wishes } from '@/features/kids/api';
import { journalEntries, reflections } from '@/features/me/api';
import { moneyItems, moneyPots } from '@/features/money/api';
import { quickNotes, saveQuickNote } from '@/features/notes/api';
import { checkIns, goals } from '@/features/us/api';
import { addDays, today } from '@/lib/dates';
import type { Look, Offer, Seen } from './about';

/** Loads what Flow may look at, at the moment someone asks. Nothing else is loaded. */
export async function gather(on: Look[], me: string, usesEnergy: boolean): Promise<Seen> {
  const seen: Seen = {};
  const now = today();
  await Promise.all([
    on.includes('home') && Promise.all([openTasks(), shoppingLists(), householdNotes(), eventsBetween(now, addDays(now, 21)), routine()])
      .then(([tasks, lists, notes, events, items]) => { seen.home = { tasks, lists, notes, events, routine: items }; }),
    on.includes('us') && Promise.all([goals(), checkIns()]).then(([list, last]) => { seen.us = { goals: list, checkIns: last }; }),
    on.includes('money') && Promise.all([moneyItems(), moneyPots(), businesses()]).then(([items, pots, list]) => { seen.money = { items, pots, businesses: list }; }),
    on.includes('business') && businesses().then((list) => { seen.business = { businesses: list, me }; }),
    on.includes('kids') && Promise.all([children(), jobs(), wishes(), wants(), balances()])
      .then(([kids, work, wished, wanted, points]) => { seen.kids = { children: kids, jobs: work, wishes: wished, wants: wanted, balances: points }; }),
    on.includes('me') && Promise.all([journalEntries(), reflections(), quickNotes(), usesEnergy ? energyDays() : []])
      .then(([journal, felt, notes, days]) => { seen.me = { journal, reflections: felt, notes, energy: days.find((d) => d.day === now) ?? null }; }),
  ]);
  return seen;
}

/** Puts one thing that Flow offered into the app. */
export async function addOffer({ kind, title, day, time, who }: Offer, ids: { me: string; partner: string | null; relationshipId: string }): Promise<unknown> {
  const { me, relationshipId } = ids;
  const assigned_to = who === 'reader' ? me : who === 'partner' ? ids.partner : null;
  if (kind === 'task') return saveTask(relationshipId, { ...newTask(), title, assigned_to, ...(day && { due_on: day, limit_from: today() }) });
  if (kind === 'event') return saveEvent(relationshipId, { ...newEvent(day!), title, start_time: time, assigned_to });
  if (kind === 'reminder') return saveNote(relationshipId, { kind: 'reminder', title, body: '', remind_on: day, voice_path: null });
  if (kind === 'note') return saveQuickNote({ body: title, shared: false, voice: null }, me, relationshipId);
  const [list] = await shoppingLists();
  return list ? saveItem(relationshipId, { list_id: list.id, name: title, quantity: '' }) : saveListWithItem(relationshipId, 'Shopping', title);
}
