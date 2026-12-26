import type { Minute, Slot } from '../day/plan.ts';

/** How long before something a child hears about it. */
export const before = 10;
/** This long after the start it is still worth saying. */
const late = 20;

export interface HeadsUp { key: string; slot: Slot; /** After the video, soon, or now. */ when: 'after' | 'soon' | 'now' }

/**
 * What to tell a child, if anything. A video is never cut off: whatever starts before it ends is said while it plays,
 * right from the beginning, and once more when the video is over.
 */
export function headsUp(slots: Slot[], now: Minute, video: { ends: Minute | null } | null, told: ReadonlySet<string>): HeadsUp | null {
  for (const slot of slots) {
    if (slot.done || now > slot.from + late) continue;
    const [early, start] = [`${slot.id}:early`, `${slot.id}:now`];
    if (video) {
      const starts = slot.from <= Math.max(now + before, video.ends ?? 0);
      if (starts && !told.has(early) && !told.has(start)) return { key: early, slot, when: 'after' };
    } else if (now >= slot.from) {
      if (!told.has(start)) return { key: start, slot, when: 'now' };
    } else if (now >= slot.from - before && !told.has(early)) return { key: early, slot, when: 'soon' };
  }
  return null;
}
