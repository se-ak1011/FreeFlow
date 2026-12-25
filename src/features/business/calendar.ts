import type { Business, EventTag, HouseEvent } from '../../lib/types.ts';
import type { Mode } from '../../theme.ts';
import { entriesBetween, tagColors, type Entry } from '../calendar/entries.ts';

/** Paused ideas can wait. */
export const activeOnes = (list: Business[]) => list.filter((b) => b.stage !== 'paused');

/** Each business has a colour of its own, by which one came first. */
export const colourTags = (list: Business[]): EventTag[] => list.map((b, i) => ({ id: b.id, name: b.name, color: tagColors[i % tagColors.length].value }));

/** An event of a business as the calendar knows them, with the business in the place of a tag. */
export const asEvents = (list: Business[]): HouseEvent[] => list.flatMap((b) => b.business_events.map(({ business_id, ...event }) =>
  ({ ...event, tag_id: business_id, assigned_to: null, voice_path: null, created_by: null, created_at: '' })));

/** Events and to-dos of these businesses. `all` keeps the colours the same when some are left out. */
export function businessEntries(all: Business[], shown: Business[], from: string, to: string, hidden: string[] = [], mode: Mode = 'light'): Entry[] {
  const entries = entriesBetween({
    events: asEvents(shown), tags: colourTags(all), tasks: [], notes: [], money: [],
    todos: shown.flatMap((b) => b.business_tasks.filter((t) => !t.completed_at)),
  }, from, to, '', hidden, mode);
  // With only one there is no need to say which.
  return all.length > 1 ? entries : entries.map((e) => ({ ...e, tag: undefined }));
}
