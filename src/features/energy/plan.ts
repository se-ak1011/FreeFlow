import type { EnergyDay, EnergyTag, PlanItem } from '../../lib/types.ts';
import type { Waiting } from '../dashboard/piles.ts';

export type Level = 1 | 2 | 3 | 4;
/** How much effort fits in a day, to start from. */
export const levels: { value: Level; label: string; budget: number }[] = [
  { value: 1, label: 'Empty', budget: 2 }, { value: 2, label: 'Low', budget: 4 }, { value: 3, label: 'Some', budget: 7 }, { value: 4, label: 'Good', budget: 10 },
];
export const efforts = [{ value: 1, label: 'Light' }, { value: 2, label: 'Medium' }, { value: 3, label: 'Heavy' }];
export const symptoms = ['Pain', 'Fatigue', 'Brain fog', 'Sensory overload', 'Joints', 'Poor sleep', 'Headache', 'Dizzy', 'Anxious', 'Shutdown'];
/** Things that never make it onto a list, but do cost energy. */
export const everyday = ['Shower', 'Cook', 'Laundry', 'Go out', 'Appointment', 'Phone call'];

export const isDone = (i: PlanItem) => Boolean(i.done_at || i.task?.completed_at || i.todo?.completed_at);
export const total = (items: PlanItem[]) => items.reduce((sum, i) => sum + i.effort, 0);
export const isLow = (day?: EnergyDay) => Boolean(day?.level && day.level <= 2);
export const activeTag = (tags: EnergyTag[], person: string | undefined, now: string) => tags.find((t) => t.user_id === person && t.until >= now);

/** What the same thing cost last time. `items` has the newest first. */
export const effortOf = (title: string, items: PlanItem[]) => items.find((i) => i.title.toLowerCase() === title.toLowerCase())?.effort ?? 2;

/** The one thing to do next: the most urgent that still fits today, or nothing if today is full. */
export function pickOne(waiting: Waiting[], items: PlanItem[], room: number): Waiting | null {
  return waiting.find((w) => effortOf(w.title, items) <= room) ?? null;
}
