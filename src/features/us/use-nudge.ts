import { useEffect, useSyncExternalStore } from 'react';
import { useCouple } from '@/features/account/session';
import { useBridges, useCheckIns, useSubmissions } from '@/features/dashboard/data';
import { today } from '@/lib/dates';
import { storage } from '@/lib/storage';
import { nudgesOf } from './status';

/** What someone put off until tomorrow, or has seen, on this phone. */
const file = 'nudges';
type Put = Record<string, string>;
let put: Put | null = null;
const listeners = new Set<() => void>();
const set = (next: Put) => { put = next; listeners.forEach((l) => l()); };
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
async function load() {
  if (put) return;
  let saved: Put = {};
  try { saved = JSON.parse(await storage.getItem(file) ?? '{}') as Put; } catch { /* Then everything is new. */ }
  if (!put) set(saved);
}
async function keep(id: string, value: string) {
  await load();
  if (put![id] === value) return;
  set({ ...put, [id]: value });
  try { await storage.setItem(file, JSON.stringify(put)); } catch { /* Then it is only until the app closes. */ }
}
export const putOff = (id: string) => void keep(id, today());
export const nudgeSeen = (id: string) => void keep(id, 'seen');

/** Until which day things were put away, by what they are about. Nothing until that is known. */
export function usePutOff() {
  useEffect(() => { void load(); }, []);
  return useSyncExternalStore(listen, () => put, () => put);
}

/** What the partner did that waits for this person. `here`: whether to say so now. */
export function useNudge() {
  const { me, partner, couple } = useCouple();
  const [checkIns, submissions, bridges] = [useCheckIns().data, useSubmissions().data, useBridges().data];
  const known = usePutOff();
  if (!couple || !partner || !checkIns || !submissions || !bridges || !known) return null;
  // One at a time. What was put off lets the next one through.
  const list = nudgesOf(checkIns, submissions, bridges, me.id, partner.display_name).filter((n) => known[n.id] !== 'seen').map((n) => ({ ...n, here: known[n.id] !== today() }));
  return list.find((n) => n.here) ?? list[0] ?? null;
}
