import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { run, supabase } from '@/lib/supabase';
import type { DayMark, KidWant, RoutineItem } from '@/lib/types';
import type { BusyTime } from './plan';

/** Someone may change it on another phone while this one shows it. */
const poll = 45_000;

export const routine = () =>
  run(supabase.from('routine_items').select('id, title, picture, starts, minutes, earliest, latest, any_time, open_end, private_to, days, month_day, for_kids, child_id').order('starts').order('created_at').returns<RoutineItem[]>());
export const useRoutine = () => useLive(['routine'], routine, poll);
export const useMarks = (day: string) => useLive(['day-marks', day], () =>
  run(supabase.from('day_marks').select('day, item_id, at, minutes, state').eq('day', day).returns<DayMark[]>()), poll);
/** What the kids asked to do, from yesterday on. */
export const wants = () =>
  run(supabase.from('kid_wants').select('id, child_id, title, picture, day, answer, at, created_at').gte('day', addDays(today(), -1)).order('created_at').returns<KidWant[]>());
export const useWants = () => useLive(['kid-wants'], wants, poll);
export const useBusyTimes = (relationshipId: string) => useLive(['busy-times'], () =>
  run(supabase.rpc('busy_times', { rel: relationshipId }).returns<BusyTime[]>()) as Promise<BusyTime[]>, poll);

/** When the first parent got up, for the kids' part of the routine. */
export const useDayStarted = (relationshipId: string, day: string) => useLive(['day-started', relationshipId, day], () =>
  run(supabase.rpc('day_started', { rel: relationshipId, on_day: day })) as Promise<string | null>, poll);

export type RoutineDraft = Omit<RoutineItem, 'id'> & { id?: string };
export const saveRoutine = (relationship_id: string, { id, ...values }: RoutineDraft) =>
  run(id ? supabase.from('routine_items').update(values).eq('id', id) : supabase.from('routine_items').insert({ ...values, relationship_id }));
export const addRoutine = (relationship_id: string, items: RoutineDraft[]) => run(supabase.from('routine_items').insert(items.map((i) => ({ ...i, relationship_id }))));
export const deleteRoutine = (id: string) => run(supabase.from('routine_items').delete().eq('id', id));

/** Another time, length or state for one day. Without either, it is as usual again. */
export const saveMark = (relationship_id: string, mark: DayMark) => run(mark.at || mark.state || mark.minutes
  ? supabase.from('day_marks').upsert({ ...mark, relationship_id })
  : supabase.from('day_marks').delete().eq('relationship_id', relationship_id).eq('day', mark.day).eq('item_id', mark.item_id));

/** An appointment that takes longer, or less long. */
export const saveEnd = (kind: 'event' | 'work', id: string, end_time: string) => run(supabase.from(kind === 'work' ? 'business_events' : 'events').update({ end_time }).eq('id', id));

export const askToDo = (relationship_id: string, want: Pick<KidWant, 'child_id' | 'title' | 'picture' | 'day'>) => run(supabase.from('kid_wants').insert({ ...want, relationship_id }));
export const neverMind = (id: string) => run(supabase.from('kid_wants').delete().eq('id', id));
export const answerWant = (id: string, answer: KidWant['answer'], at: string | null) => run(supabase.from('kid_wants').update({ answer, at }).eq('id', id));
