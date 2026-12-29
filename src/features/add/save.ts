import { startTimer } from '@/features/clock/store';
import { newEvent } from '@/features/calendar/sheets';
import { deleteEvent, deleteTask, saveEvent, saveTask, type Draft } from '@/features/home/api';
import { saveMark } from '@/features/day/api';
import { toTime } from '@/features/day/plan';
import { onDayOnly, withLimit } from '@/features/home/limits';
import { isSerious } from '@/features/home/serious';
import { newTask } from '@/features/home/parts';
import { deleteBusinessEvent, deleteBusinessTask, saveBusinessEvent, saveBusinessTask } from '@/features/business/api';
import { withLength } from '@/features/business/limits';
import { newExpense, newIncome } from '@/features/business/sheets';
import { newTodo } from '@/features/business/todos';
import { deleteGoal, saveGoal } from '@/features/us/api';
import { today } from '@/lib/dates';
import { run, supabase } from '@/lib/supabase';
import type { Business, HouseEvent, ShoppingList } from '@/lib/types';
import type { Understood } from './sort';

export interface Where {
  me: string;
  /** For what is done together, and for what someone keeps to themselves: the same for anybody but housemates. */ shared: string; mine: string;
  who: string | null; child: string | null; business?: Business; list?: Pick<ShoppingList, 'id'>; couple: boolean;
}
type Undo = (() => Promise<unknown>) | null;

const insert = async (table: string, values: object): Promise<Undo> => {
  const { id } = await run(supabase.from(table).insert(values).select('id').single<{ id: string }>());
  return () => run(supabase.from(table).delete().eq('id', id));
};
export const eventOf = (u: Understood, who: string | null): Draft<HouseEvent> => ({ ...newEvent(u.day ?? today()), title: u.title, start_time: u.minute === null ? null : toTime(u.minute), assigned_to: who });
/** On its day, or by it if that is the last one. Without a day it is done within a week, unless that would make up a deadline. */
const dayOf = (u: Understood, week: object) => (u.day ? (u.by ? { due_on: u.day, limit_from: today(), serious: true } : onDayOnly(u.day)) : isSerious({ title: u.title, due_on: null }) ? { due_on: null, limit_from: null } : week);
export const taskOf = (u: Understood, who: string | null) => ({ ...newTask(), title: u.title, assigned_to: who, ...dayOf(u, withLimit(7)) });
export const todoOf = (u: Understood, business: string) => ({ ...newTodo(business, u.title), ...dayOf(u, withLength(7)) });
export const entryOf = (u: Understood, business: Business) => ({ ...(u.direction === 'in' ? newIncome(business) : newExpense(business)), title: u.title, amount: u.amount ?? 0, happened_on: u.day ?? today() });
export const moneyOf = (u: Understood) => ({
  direction: u.direction, title: u.title, amount: u.amount ?? 0, category: u.direction === 'in' && /salary|wage|pay/i.test(u.title) ? 'salary' : 'other', repeats: u.repeats, starts_on: u.day ?? today(), ends_on: null, paid_by: null,
});

/** Puts one thing where it belongs. Gives its id if it is something for the day, and how to take it back. */
export async function put(u: Understood, w: Where): Promise<{ undo: Undo; id?: string }> {
  const at = async (item_id: string) => { if (u.minute !== null && u.day) await saveMark(w.shared, { day: u.day, item_id, at: toTime(u.minute), minutes: null, state: null }); };
  switch (u.kind) {
    case 'todo': { const id = await saveTask(w.shared, taskOf(u, w.who)); await at(id); return { id, undo: () => deleteTask(id) }; }
    case 'work': { const id = await saveBusinessTask(todoOf(u, w.business!.id)); await at(id); return { id, undo: () => deleteBusinessTask(id) }; }
    case 'event': { const id = await saveEvent(w.mine, eventOf(u, w.mine === w.shared ? w.who : null)); return { id, undo: () => deleteEvent(id) }; }
    case 'plan': { const id = await saveBusinessEvent({ ...eventOf(u, null), tag_id: w.business!.id }); return { id, undo: () => deleteBusinessEvent(id) }; }
    case 'buy': {
      const list = w.list?.id ?? (await run(supabase.from('shopping_lists').insert({ relationship_id: w.shared, name: 'Shopping' }).select('id').single<{ id: string }>())).id;
      const rows = await run(supabase.from('shopping_items').insert(u.items.map((name) => ({ relationship_id: w.shared, list_id: list, name, quantity: '' }))).select('id').returns<{ id: string }[]>());
      return { undo: () => run(supabase.from('shopping_items').delete().in('id', rows.map((r) => r.id))) };
    }
    case 'money': return { undo: await insert('money_items', { ...moneyOf(u), relationship_id: w.mine }) };
    case 'entry': return { undo: await insert('business_entries', entryOf(u, w.business!)) };
    case 'note': return { undo: await insert('quick_notes', { body: u.title, voice_path: null, owner_id: w.me, relationship_id: null }) };
    case 'journal': return { undo: await insert('journal_entries', { entry_date: today(), title: '', body: u.title, category: null, voice_path: null }) };
    case 'sticky': return { undo: await insert('suggestions', { relationship_id: w.shared, title: u.title, note: '', asks: false, day: null, starts: null }) };
    case 'job': return { undo: await insert('kid_jobs', { relationship_id: w.mine, child_id: w.child, title: u.title, points: 1, daily: true, picture: null }) };
    case 'goal': { const id = await saveGoal(w.mine, { kind: 'goal', category: w.couple ? 'communication' : 'other', title: u.title, description: '', target_on: null }); return { undo: () => deleteGoal(id) }; }
    case 'timer': await startTimer(u.length! * 60_000, u.title); return { undo: null };
  }
}
