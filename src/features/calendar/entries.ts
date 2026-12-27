import { addDays, dayLabel, daysBetween, fromDay } from '../../lib/dates.ts';
import type { BusinessTask, EventTag, HouseEvent, HouseholdNote, MoneyItem, Task } from '../../lib/types.ts';
import { onBackground, type Mode } from '../../theme.ts';
import { paymentDates } from '../money/schedule.ts';
import { birthdaysBetween, type Person } from '../profile/about.ts';

/** Colours that stay apart, also for people who see colour differently. */
export const tagColors = [
  { value: 'lilac', label: 'Lilac', fill: '#9B78DE' }, { value: 'gold', label: 'Gold', fill: '#C08A12' }, { value: 'teal', label: 'Teal', fill: '#009688' },
  { value: 'orange', label: 'Orange', fill: '#C8642F' }, { value: 'blue', label: 'Blue', fill: '#3573C9' }, { value: 'green', label: 'Green', fill: '#5B9B2E' },
  { value: 'brick', label: 'Brick', fill: '#A03B34' },
];
export const starterTags = [
  { name: 'Us', color: 'lilac' }, { name: 'Family', color: 'gold' }, { name: 'Health', color: 'teal' },
  { name: 'Fun', color: 'orange' }, { name: 'Work', color: 'blue' }, { name: 'Trips', color: 'green' },
];
export const kindColors = { light: { task: '#7C7494', money: '#3D3553' }, dark: { task: '#8F86A8', money: '#E4DCF3' } };
export const fillOf = (color: string, mode: Mode) => onBackground(tagColors.find((c) => c.value === color)?.fill ?? tagColors[0].fill, mode);

/** One line on one or more days. The same event has an entry for each time it happens. */
export interface Entry {
  key: string; from: string; to: string; title: string; color: string; person: string | null; time: string;
  tag?: EventTag;
  /** From the calendar of the businesses. */
  business?: boolean;
  source: { kind: 'event'; event: HouseEvent } | { kind: 'task'; task: Task } | { kind: 'reminder'; note: HouseholdNote } | { kind: 'money'; item: MoneyItem } | { kind: 'todo'; todo: BusinessTask } | { kind: 'birthday'; id: string; turns: number | null };
}

/** Postgres returns 'HH:MM:SS'; the app shows 'HH:MM'. */
export const eventTime = (event: Pick<HouseEvent, 'start_time' | 'end_time'>) =>
  event.start_time ? event.start_time.slice(0, 5) + (event.end_time ? ` to ${event.end_time.slice(0, 5)}` : '') : '';

/** Everything on these days, in the order of the day. `plain` is the colour of events without a tag. */
export function entriesBetween(all: { events: HouseEvent[]; tags: EventTag[]; tasks: Task[]; notes: HouseholdNote[]; money: MoneyItem[]; /** Of businesses, which are the tags then. */ todos?: BusinessTask[]; /** From your profiles. */ people?: Person[] }, from: string, to: string, plain: string, hidden: string[] = [], mode: Mode = 'light'): Entry[] {
  const kinds = kindColors[mode];
  const shows = (id: string) => !hidden.includes(id);
  const entries: Entry[] = [];
  for (const event of all.events) {
    if (event.tag_id && !shows(event.tag_id)) continue;
    const tag = all.tags.find((t) => t.id === event.tag_id);
    const length = event.end_date ? daysBetween(event.event_date, event.end_date) : 0;
    const starts = paymentDates({ repeats: event.repeats, starts_on: event.event_date, ends_on: event.repeats_until }, addDays(from, -length), to);
    for (const day of starts) {
      entries.push({
        key: event.id + day, from: day, to: addDays(day, length), title: event.title, person: event.assigned_to, time: eventTime(event), tag,
        color: tag ? fillOf(tag.color, mode) : plain, source: { kind: 'event', event },
      });
    }
  }
  // An event someone made for it themselves is enough.
  for (const { person, day, turns } of birthdaysBetween(all.people ?? [], from, to)) {
    if (entries.some((e) => e.from === day && /birthday/i.test(e.title))) continue;
    entries.push({ key: `birthday${person.id}${day}`, from: day, to: day, title: `${person.name} birthday`, color: plain, person: null, time: '', source: { kind: 'birthday', id: person.id, turns } });
  }
  const single = (day: string | null, entry: Pick<Entry, 'key' | 'title' | 'person' | 'source' | 'color' | 'tag'>) => {
    if (day && day >= from && day <= to) entries.push({ ...entry, from: day, to: day, time: '' });
  };
  if (shows('tasks')) {
    for (const task of all.tasks) single(task.due_on, { key: task.id, title: task.title, person: task.assigned_to, color: kinds.task, source: { kind: 'task', task } });
    for (const note of all.notes) if (note.kind === 'reminder' && !note.done_at) single(note.remind_on, { key: note.id, title: note.title, person: null, color: kinds.task, source: { kind: 'reminder', note } });
  }
  if (shows('money')) {
    for (const item of all.money) for (const day of paymentDates(item, from, to)) single(day, { key: item.id + day, title: item.title, person: item.paid_by, color: kinds.money, source: { kind: 'money', item } });
  }
  for (const todo of all.todos ?? []) {
    const tag = all.tags.find((t) => t.id === todo.business_id);
    if (shows(todo.business_id)) single(todo.due_on, { key: todo.id, title: todo.title, person: null, color: tag ? fillOf(tag.color, mode) : plain, tag, source: { kind: 'todo', todo } });
  }
  const rank = { birthday: 0, event: 0, reminder: 1, task: 2, todo: 2, money: 3 };
  return entries.sort((a, b) => a.from.localeCompare(b.from) || rank[a.source.kind] - rank[b.source.kind] || a.time.localeCompare(b.time) || a.title.localeCompare(b.title));
}

export const onDay = (entries: Entry[], day: string) => entries.filter((e) => e.from <= day && e.to >= day);

/** Monday of the week that `day` is in. */
export const weekStart = (day: string) => addDays(day, -((fromDay(day).getDay() + 6) % 7));
export const weekOf = (day: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));
export const weekLabel = (day: string) => {
  const [first, last] = [weekStart(day), addDays(weekStart(day), 6)];
  const short = (d: string, month: boolean) => fromDay(d).toLocaleDateString('en-GB', { day: 'numeric', ...(month && { month: 'short' }) });
  return `${short(first, first.slice(0, 7) !== last.slice(0, 7))} to ${short(last, true)} ${last.slice(0, 4)}`;
};

/** Rows of bars for the days of a week, so that something lasting several days is one straight line. */
export function lanes(entries: Entry[], days: (string | null)[]): (Entry | null)[][] {
  const result: (Entry | null)[][] = [];
  // Longer ones first: they need the straightest line.
  const inWeek = entries.filter((e) => days.some((d) => d && e.from <= d && e.to >= d))
    .sort((a, b) => daysBetween(b.from, b.to) - daysBetween(a.from, a.to) || a.from.localeCompare(b.from));
  for (const entry of inWeek) {
    const covers = days.map((d) => Boolean(d && entry.from <= d && entry.to >= d));
    let lane = result.find((row) => covers.every((c, i) => !c || !row[i]));
    if (!lane) result.push(lane = days.map(() => null));
    covers.forEach((c, i) => { if (c) lane[i] = entry; });
  }
  return result;
}

export const spanLabel = (e: Entry) => (e.from === e.to ? '' : `${dayLabel(e.from)} to ${dayLabel(e.to)}`);
