import { addDays } from '../../lib/dates.ts';
import type { HouseEvent, HouseholdNote, QuickNote, Reward, Suggestion, Task } from '../../lib/types.ts';
import type { Urgency } from '../../theme.ts';
import { lastWord } from '../us/ideas.ts';

/** How much a dot stands out. Red is for what can't wait, orange for a look when you can. */
export type Level = 'red' | 'orange' | 'new';
export interface News {
  id: string;
  area: 'household' | 'calendar' | 'notes' | 'us';
  title: string; detail: string; level: Level; urgency?: Urgency; at: string;
  open: { kind: 'task'; task: Task } | { kind: 'past'; task: Task } | { kind: 'note'; note: QuickNote } | { kind: 'reminder'; note: HouseholdNote } | { kind: 'event'; event: HouseEvent } | { kind: 'suggestion'; suggestion: Suggestion } | { kind: 'surprise'; reward: Reward };
}
export interface NewsSource { open: Task[]; done: Task[]; quickNotes: QuickNote[]; notes: HouseholdNote[]; events: HouseEvent[]; suggestions: Suggestion[]; rewards: Reward[];
  /** What you looked at, and when. */
  seen: { item_id: string; seen_at: string }[];
}

/** After this many days something isn't new any more, whether or not you looked. */
const fresh = 14;
const order: Record<Level, number> = { red: 0, orange: 1, new: 2 };

/** What your partner did or added that you haven't looked at yet: urgent first, then the latest. */
export function collectNews(from: NewsSource, partner: { id: string; name: string } | null, me: string, today: string): News[] {
  if (!partner) return [];
  const since = addDays(today, -fresh);
  const seen = new Map(from.seen.map((s) => [s.item_id, Date.parse(s.seen_at)]));
  const isNew = (at: string, id: string) => at >= since && Date.parse(at) > (seen.get(id) ?? 0);
  const theirs = (row: { id: string; created_by: string | null; created_at: string }) => row.created_by === partner.id && isNew(row.created_at, row.id);
  const all: News[] = [];
  for (const task of from.done) {
    const at = task.outcome_at ?? task.completed_at!;
    // Whoever wrote it has seen it already.
    if (!(task.outcome || task.urgency || task.outcome_voice_path) || !isNew(at, task.id)) continue;
    all.push({
      id: task.id, area: 'household', title: task.title, detail: task.outcome || (task.outcome_voice_path ? 'Listen to the voice note' : 'Done'), at,
      level: task.urgency === 'red' || task.urgency === 'orange' ? task.urgency : 'new', urgency: task.urgency ?? undefined, open: { kind: 'past', task },
    });
  }
  for (const task of from.open) if (task.assigned_to === me && theirs(task)) all.push({ id: task.id, area: 'household', title: task.title, detail: `${partner.name} gave you this to-do`, level: 'new', at: task.created_at, open: { kind: 'task', task } });
  for (const note of from.quickNotes) if (note.relationship_id && theirs(note)) all.push({ id: note.id, area: 'notes', title: note.body, detail: `Note from ${partner.name}`, level: 'new', at: note.created_at, open: { kind: 'note', note } });
  for (const note of from.notes) if (theirs(note)) all.push({ id: note.id, area: 'household', title: note.title, detail: `${partner.name} added a reminder`, level: 'new', at: note.created_at, open: { kind: 'reminder', note } });
  for (const s of from.suggestions) if (s.changed_by === partner.id && isNew(s.changed_at, s.id)) all.push({ id: s.id, area: 'us', title: s.title, detail: lastWord(s, partner, today), level: 'new', at: s.changed_at, open: { kind: 'suggestion', suggestion: s } });
  // Never says what it is: someone may be looking along.
  for (const reward of from.rewards) if (reward.won_by === me && isNew(reward.won_at!, reward.id)) all.push({ id: reward.id, area: 'household', title: 'A surprise for you', detail: `${partner.name} hid it in “${reward.task?.title ?? 'a to-do'}”`, level: 'new', at: reward.won_at!, open: { kind: 'surprise', reward } });
  for (const event of from.events) {
    // The yes that put it there is news already.
    if (from.suggestions.some((s) => s.event_id === event.id)) continue;
    if (theirs(event) && ((event.end_date ?? event.event_date) >= today || event.repeats !== 'once')) all.push({ id: event.id, area: 'calendar', title: event.title, detail: `${partner.name} added this to the calendar`, level: 'new', at: event.created_at, open: { kind: 'event', event } });
  }
  return all.sort((a, b) => order[a.level] - order[b.level] || b.at.localeCompare(a.at));
}

export const worst = (levels: Level[]): Level => (levels.includes('red') ? 'red' : levels.includes('orange') ? 'orange' : 'new');
