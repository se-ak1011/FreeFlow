import type { DayMark, RoutineItem, Task } from '../../lib/types.ts';
import { isOn, toMinute, type Minute, type Slot } from './plan.ts';

/** Something of yesterday that is over and that nobody ticked off. */
export type Left = Pick<Slot, 'id' | 'title'> & { kind: 'routine' | 'task'; from: Minute };
/** Until then Home asks about yesterday. After that it is only on Today. */
export const askUntil = 14 * 60;

/** What of yesterday had a time and is still open: for this person, or for everybody. `used`: nobody hears about a day on which they didn't use the app. */
export function leftOf(day: string, routine: RoutineItem[], marks: DayMark[], tasks: Pick<Task, 'id' | 'title' | 'assigned_to'>[], me: string, used: boolean): Left[] {
  if (!used && !marks.some((m) => m.state === 'done')) return [];
  const markOf = (id: string) => marks.find((m) => m.item_id === id);
  const list: Left[] = [
    ...routine.filter((r) => isOn(r, day) && (!r.any_time || markOf(r.id)?.at) && !markOf(r.id)?.state && (!r.private_to || r.private_to === me))
      .map((r) => ({ id: r.id, title: r.title, kind: 'routine' as const, from: toMinute(markOf(r.id)?.at ?? r.starts) })),
    ...tasks.filter((t) => markOf(t.id)?.at && !['skipped', 'done'].includes(markOf(t.id)?.state ?? '') && (!t.assigned_to || t.assigned_to === me))
      .map((t) => ({ id: t.id, title: t.title, kind: 'task' as const, from: toMinute(markOf(t.id)!.at!) })),
  ];
  return list.sort((a, b) => a.from - b.from);
}
