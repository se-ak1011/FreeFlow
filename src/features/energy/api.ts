import { useQueryClient } from '@tanstack/react-query';
import { useCouple } from '@/features/account/session';
import { setBusinessTaskDone } from '@/features/business/api';
import { useBusinesses, useOpenTasks } from '@/features/dashboard/data';
import { collectPiles, type Waiting } from '@/features/dashboard/piles';
import { setTaskDone } from '@/features/home/api';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { run, supabase } from '@/lib/supabase';
import type { EnergyDay, EnergyTag, PlanItem } from '@/lib/types';

/** How far back the overview goes, today included. */
export const daysShown = 14;
const since = () => addDays(today(), 1 - daysShown);

// Someone who doesn't use this loads nothing of it, apart from their partner's tag.
export const useDays = () => useLive(['energy', 'days'], () =>
  run(supabase.from('energy_days').select('day, level, budget, symptoms, quiet').gte('day', since()).order('day').returns<EnergyDay[]>()), undefined, useCouple().settings.energy);
export const usePlan = () => useLive(['energy', 'plan'], () =>
  run(supabase.from('energy_plan').select('id, day, title, effort, done_at, task:tasks(id, completed_at), todo:business_tasks(id, completed_at)')
    .gte('day', since()).order('created_at', { ascending: false }).returns<PlanItem[]>()), undefined, useCouple().settings.energy);
export const useTags = () => useLive(['energy', 'tags'], () => run(supabase.from('energy_tags').select('user_id, kind, message, until').returns<EnergyTag[]>()));

/** Open tasks and business to-dos that could go into today's plan, most urgent first. */
export function useWaiting(planned: PlanItem[]): Waiting[] {
  const { me } = useCouple();
  const tasks = useOpenTasks().data ?? [];
  const businesses = useBusinesses().data ?? [];
  const taken = planned.map((p) => p.task?.id ?? p.todo?.id);
  return collectPiles({ tasks, businesses, notes: [], lists: [], goals: [], checkIns: [], submissions: [], conversations: [], money: [] }, me.id)
    .filter((w) => w.tick && !taken.includes(w.id));
}

/** Changes something about today: at once here, then saved, so that quick taps all count. */
export function useSaveDay() {
  const client = useQueryClient();
  return async (change: (now: EnergyDay) => Partial<Omit<EnergyDay, 'day'>>) => {
    const key = ['energy', 'days'];
    const day = today();
    await client.cancelQueries({ queryKey: key });
    const days = client.getQueryData<EnergyDay[]>(key) ?? [];
    const now = days.find((d) => d.day === day) ?? { day, level: null, budget: null, symptoms: [], quiet: true };
    const next = { ...now, ...change(now) };
    client.setQueryData(key, [...days.filter((d) => d.day !== day), next]);
    try {
      // One after the other: the last tap is what stays.
      await (saving = saving.catch(() => {}).then(() => run(supabase.from('energy_days').upsert(next))));
    } catch (error) {
      notify(errorMessage(error));
      void client.invalidateQueries({ queryKey: key });
    }
  };
}
let saving: Promise<unknown> = Promise.resolve();

export const addToPlan = (title: string, effort: number, from?: Waiting) => run(supabase.from('energy_plan').insert({
  day: today(), title, effort, task_id: from?.tick === 'task' ? from.id : null, business_task_id: from?.tick === 'todo' ? from.id : null,
}));
export const setEffort = (id: string, effort: number) => run(supabase.from('energy_plan').update({ effort }).eq('id', id));
export const removeFromPlan = (id: string) => run(supabase.from('energy_plan').delete().eq('id', id));
/** Ticks it off on its own list too. */
export async function setPlanDone(item: PlanItem, done: boolean) {
  if (item.task) await setTaskDone(item.task.id, done);
  if (item.todo) await setBusinessTaskDone(item.todo.id, done);
  await run(supabase.from('energy_plan').update({ done_at: done ? new Date().toISOString() : null }).eq('id', item.id));
}

export const saveTag = (tag: EnergyTag) => run(supabase.from('energy_tags').upsert(tag));
export const removeTag = (userId: string) => run(supabase.from('energy_tags').delete().eq('user_id', userId));
