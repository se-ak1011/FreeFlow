import { useQueryClient } from '@tanstack/react-query';
import { useCouple } from '@/features/account/session';
import { setBusinessTaskDone } from '@/features/business/api';
import { useMyBusinesses } from '@/features/business/whose';
import { useOpenTasks } from '@/features/dashboard/data';
import { collectPiles, type Waiting } from '@/features/dashboard/piles';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { announce } from '@/lib/live';
import { run, supabase } from '@/lib/supabase';
import type { EnergyDay, EnergyTag } from '@/lib/types';

// Someone who doesn't use this loads nothing of it, apart from their partner's tag.
export const energyDays = () =>
  run(supabase.from('energy_days').select('day, level, budget, symptoms, quiet').gte('day', addDays(today(), -1)).order('day').returns<EnergyDay[]>());
export const useDays = () => useLive(['energy', 'days'], energyDays, undefined, useCouple().settings.energy);
export const useToday = () => useDays().data?.find((d) => d.day === today());
export const useTags = () => useLive(['energy', 'tags'], () => run(supabase.from('energy_tags').select('user_id, kind, message, until').returns<EnergyTag[]>()));

/** Open tasks and business to-dos, most urgent first. */
export function useWaiting(): Waiting[] {
  const { me } = useCouple();
  const tasks = useOpenTasks().data ?? [];
  const businesses = useMyBusinesses();
  return collectPiles({ tasks, businesses, notes: [], lists: [], goals: [], checkIns: [], submissions: [], conversations: [], money: [] }, me.id).filter((w) => w.tick);
}
export const finishTodo = (w: Waiting) => setBusinessTaskDone(w.id, true);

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
      announce();
    } catch (error) {
      notify(errorMessage(error));
      void client.invalidateQueries({ queryKey: key });
    }
  };
}
let saving: Promise<unknown> = Promise.resolve();

export const saveTag = (tag: EnergyTag) => run(supabase.from('energy_tags').upsert(tag));
export const removeTag = (userId: string) => run(supabase.from('energy_tags').delete().eq('user_id', userId));
