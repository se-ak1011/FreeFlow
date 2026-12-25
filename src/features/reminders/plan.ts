import { addDays, daysBetween, fromDay, toDay } from '../../lib/dates.ts';
import type { HouseEvent, HouseholdNote, MoneyItem, Task } from '../../lib/types.ts';
import { entriesBetween, onDay, type Entry } from '../calendar/entries.ts';

/** What someone chose for one event or task, instead of the usual. */
export type Own =
  /** Minutes before an event starts, or null for no reminder. */
  | { before: number | null }
  /** A moment to be reminded of a task. */
  | { day: string; time: string };

export interface ReminderSettings {
  on: boolean;
  /** Minutes before an event starts. */
  before: number | null;
  /** When the message about the day comes, 'HH:MM'. */
  morning: string | null;
  /** The same about tomorrow. */
  evening: string | null;
  payments: boolean;
  /** Whether a locked screen shows what it is about. */
  show: boolean;
  /** A day on which nothing comes at all. */
  quiet: string | null;
  own: Record<string, Own>;
}
export const usual: ReminderSettings = { on: false, before: 30, morning: '08:30', evening: null, payments: true, show: true, quiet: null, own: {} };

export interface Reminder { id: string; at: number; title: string; body: string; url: string }

/** iPhones keep 64 at most. */
const most = 50;
const ahead = 30;
const aDay = 24 * 60;

/** The days that have to be loaded, from and to. */
export const reach = (today: string): [string, string] => [today, addDays(today, ahead + 1)];

const moment = (day: string, time: string) => {
  const d = fromDay(day);
  const [h, m] = time.split(':').map(Number);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime();
};

const count = (n: number, word: string) => (n ? [`${n} ${word}${n === 1 ? '' : 's'}`] : []);
const joined = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]);

export const beforeLabel = (minutes: number) => (minutes === 0 ? 'At the start' : minutes === aDay ? '1 day before' : minutes % 60 ? `${minutes} minutes before` : `${minutes / 60} hour${minutes === 60 ? '' : 's'} before`);

/** One message about a whole day. A day without anything stays quiet. */
function summary(entries: Entry[], day: string, show: boolean): string | null {
  const list = onDay(entries, day);
  if (!list.length) return null;
  if (!show) {
    const of = (...kinds: Entry['source']['kind'][]) => list.filter((e) => kinds.includes(e.source.kind)).length;
    return joined([...count(of('event'), 'event'), ...count(of('task', 'reminder'), 'task'), ...count(of('money'), 'payment')]);
  }
  const start = (e: Entry) => (e.from === day && e.time ? e.time.slice(0, 5) : '');
  const lines = [...list].sort((a, b) => (start(a) || '99').localeCompare(start(b) || '99')).map((e) => [start(e), e.title].filter(Boolean).join(' '));
  return [...lines.slice(0, 5), ...(lines.length > 5 ? [`and ${lines.length - 5} more`] : [])].join('\n');
}

/** Everything this phone should say in the coming weeks, soonest first. */
export function remindersFrom(data: { events: HouseEvent[]; tasks: Task[]; notes: HouseholdNote[]; money: MoneyItem[] }, me: string, settings: ReminderSettings, now: number): Reminder[] {
  if (!settings.on) return [];
  const { before, morning, evening, show, own, quiet } = settings;
  const today = toDay(new Date(now));
  const [from, to] = reach(today);
  const out = data.money.filter((m) => m.direction === 'out');
  // What is only the other's stays with them.
  const entries = entriesBetween({ ...data, tags: [], money: settings.payments ? out : [] }, from, to, '')
    .filter((e) => e.source.kind === 'money' || !e.person || e.person === me);
  const list: Reminder[] = [];
  const add = (id: string, at: number, title: string, body: string, url: string) => { if (at > now && toDay(new Date(at)) !== quiet) list.push({ id, at, title, body, url }); };

  for (const { source, from: day, title } of entries) {
    if (source.kind !== 'event') continue;
    const { id, start_time, place } = source.event;
    const mine = own[id];
    const minutes = mine && 'before' in mine ? mine.before : start_time ? before : null;
    if (minutes === null) continue;
    const time = start_time?.slice(0, 5);
    // Without a time, only the day before makes sense.
    const at = time ? moment(day, time) - minutes * 60_000 : moment(addDays(day, -1), evening ?? '18:00');
    const when = [time ? `At ${time}` : 'All day', minutes >= aDay ? 'tomorrow' : minutes ? `in ${beforeLabel(minutes).replace(' before', '')}` : ''].filter(Boolean).join(', ');
    add(`event:${id}:${day}`, at, show ? title : 'Something is coming up', show && place ? `${when}\n${place}` : when, '/calendar');
  }
  for (const { id, title } of data.tasks) {
    const mine = own[id];
    if (mine && 'day' in mine) add(`task:${id}`, moment(mine.day, mine.time), show ? title : 'A reminder you set', 'You asked to be reminded.', '/household/tasks');
  }
  for (let day = from; daysBetween(from, day) <= ahead; day = addDays(day, 1)) {
    if (morning) { const text = summary(entries, day, show); if (text) add(`morning:${day}`, moment(day, morning), 'Today', text, '/home'); }
    if (evening) { const next = addDays(day, 1); const text = summary(entries, next, show); if (text) add(`evening:${day}`, moment(day, evening), 'Tomorrow', text, '/calendar'); }
  }
  return list.sort((a, b) => a.at - b.at).slice(0, most);
}
