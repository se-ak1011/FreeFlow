import { useCouple } from '@/features/account/session';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { run, supabase } from '@/lib/supabase';
import type { Activity } from '@/lib/types';
import { longest } from './busy';

const poll = 30_000;
/** What the two of you started since yesterday. */
export const activities = () => run(supabase.from('activities').select('id, person_id, kind, item_id, title, day, started_at, ends_about, ended_at')
  .gte('day', addDays(today(), -1)).order('started_at', { ascending: false }).returns<Activity[]>());
export const useActivities = () => useLive(['activities'], activities, poll, Boolean(useCouple().relationship)).data ?? [];

export type Startable = Pick<Activity, 'kind' | 'item_id' | 'title'> & { /** How many minutes it usually takes from now, if known. */ minutes?: number; /** Only they know about it, so nobody hears that they are busy with it. */ own?: boolean };
export const stopActivity = (id: string) => run(supabase.from('activities').update({ ended_at: new Date().toISOString() }).eq('id', id).is('ended_at', null));
/** Starts something, next to whatever is going on already. */
export async function startActivity(relationship_id: string, me: string, { minutes, own: _, ...item }: Startable) {
  const now = new Date();
  // The same thing only goes on once, and what was forgotten yesterday is over.
  const open = () => supabase.from('activities').update({ ended_at: now.toISOString() }).eq('person_id', me).is('ended_at', null);
  await run(open().lt('started_at', new Date(now.getTime() - longest).toISOString()));
  if (item.item_id) await run(open().eq('item_id', item.item_id));
  await run(supabase.from('activities').insert({ ...item, relationship_id, day: today(), started_at: now.toISOString(), ends_about: minutes ? new Date(now.getTime() + minutes * 60_000).toISOString() : null }));
  // Nobody needs to look back at where someone was.
  await supabase.from('activities').delete().eq('person_id', me).lt('day', addDays(today(), -14));
}
