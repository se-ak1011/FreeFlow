import type { EnergyDay, EnergyTag } from '../../lib/types.ts';

export type Level = 1 | 2 | 3 | 4;
/** `enough`: how many things make a good day. */
export const levels: { value: Level; label: string; enough: number }[] = [
  { value: 1, label: 'Empty', enough: 0 }, { value: 2, label: 'Low', enough: 1 }, { value: 3, label: 'Some', enough: 2 }, { value: 4, label: 'Good', enough: 3 },
];
export const isLow = (day?: EnergyDay) => Boolean(day?.level && day.level <= 2);
export const activeTag = (tags: EnergyTag[], person: string | undefined, now: string) => tags.find((t) => t.user_id === person && t.until >= now);

/** How many things are left today. */
export const leftToday = (day: EnergyDay) => {
  const enough = levels.find((l) => l.value === day.level)?.enough ?? 0;
  return Math.min(day.budget ?? enough, enough);
};

/** The most urgent things that are enough for today. `skip` moves on to the next ones, and starts again after the last. */
export function pick<W>(waiting: W[], left: number, skip: number): W[] {
  const count = Math.min(left, waiting.length);
  return Array.from({ length: count }, (_, i) => waiting[(skip + i) % waiting.length]);
}
