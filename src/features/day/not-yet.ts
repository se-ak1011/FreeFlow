import { useEffect, useSyncExternalStore } from 'react';
import { storage } from '@/lib/storage';

/** What someone said "not yet" to, on this phone, and until when Flow leaves it alone. */
const file = 'not-yet';
const rest = 60 * 60_000;
let known: Record<string, number> | null = null;
const listeners = new Set<() => void>();
const set = (next: Record<string, number>) => { known = next; listeners.forEach((l) => l()); };
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
async function load() {
  if (known) return;
  let saved: Record<string, number> = {};
  try { saved = JSON.parse(await storage.getItem(file) ?? '{}') as Record<string, number>; } catch { /* Then Flow asks once more. */ }
  if (!known) set(saved);
}

export async function sayNotYet(id: string) {
  await load();
  const now = Date.now();
  set({ ...Object.fromEntries(Object.entries(known!).filter(([, until]) => until > now)), [id]: now + rest });
  try { await storage.setItem(file, JSON.stringify(known)); } catch { /* Then it is only until the app closes. */ }
}
/** Nothing until that is known, so that nobody is asked twice. */
export function useNotYet() {
  useEffect(() => { void load(); }, []);
  return useSyncExternalStore(listen, () => known, () => known);
}
