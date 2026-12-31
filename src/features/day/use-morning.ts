import { useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { useCouple } from '@/features/account/session';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { announce } from '@/lib/live';
import { storage } from '@/lib/storage';
import { run, supabase } from '@/lib/supabase';
import type { Morning } from '@/lib/types';
import { useMinute } from './minute';
import { isMorning, usuallyUp } from './morning';
import { toMinute } from './plan';

const key = ['mornings'];
export const mornings = () => run(supabase.from('mornings').select('day, up, felt').gte('day', addDays(today(), -28)).order('day').returns<Morning[]>());

/** Whether the day has started, and from when the routine counts. */
export function useMorning() {
  const { settings: { style } } = useCouple();
  const minute = useMinute();
  const { data } = useLive(key, mornings);
  const day = today();
  const started = data?.find((m) => m.day === day);
  const usual = usuallyUp(data ?? [], day, style.sleep);
  // Until someone says they are up, breakfast waits.
  const waiting = style.morning !== 'off' && Boolean(data) && !started && isMorning(minute, usual);
  return { started, usual, waiting, minute, known: data ?? [], up: started ? toMinute(started.up) : waiting ? minute : null };
}

/** Starts the day, or changes what was said about it: at once here, then saved. Without anything, the day hasn't started. */
export function useSaveMorning() {
  const client = useQueryClient();
  return async (morning: Morning | null) => {
    const day = today();
    await client.cancelQueries({ queryKey: key });
    const before = client.getQueryData<Morning[]>(key) ?? [];
    client.setQueryData(key, [...before.filter((m) => m.day !== day), ...(morning ? [morning] : [])]);
    try {
      await run(morning ? supabase.from('mornings').upsert(morning) : supabase.from('mornings').delete().eq('day', day));
      announce();
      // Something else may have loaded it before it was saved. The kids' part goes by it as well.
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: ['day-started'] });
      return true;
    } catch (error) {
      client.setQueryData(key, before);
      notify(errorMessage(error));
      return false;
    }
  };
}

/** Someone who isn't up yet is left alone for a while, on this phone. */
const notYet = 45 * 60_000;
const file = 'morning.later';
let later: number | null = null;
let state = { /** Whether Flow was asked to come. */ called: false, /** Whether someone said "not yet" a moment ago, and until that is known. */ quiet: true };
const listeners = new Set<() => void>();
const put = (next: Partial<typeof state>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useCalled = () => useSyncExternalStore(listen, () => state, () => state);
export const callFlow = (called = true) => put({ called });
/** Looks again whether the while is over. */
export async function checkLater() {
  try { later ??= Number(await storage.getItem(file)) || 0; } catch { later ??= 0; }
  const quiet = Date.now() < later;
  if (quiet !== state.quiet) put({ quiet });
}
export async function askLater() {
  later = Date.now() + notYet;
  put({ quiet: true, called: false });
  try { await storage.setItem(file, String(later)); } catch { /* Then it is only until the app closes. */ }
}
