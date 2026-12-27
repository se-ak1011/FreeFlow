import { addDays, dayLabel, daysBetween, fromDay, toDay } from '../../lib/dates.ts';
import type { Business, HouseEvent, HouseholdNote, MoneyItem, Task, WalletCard } from '../../lib/types.ts';
import { activeOnes, businessEntries } from '../business/calendar.ts';
import { redOn } from '../business/limits.ts';
import { entriesBetween, onDay, type Entry } from '../calendar/entries.ts';
import type { Person } from '../profile/about.ts';
import { warnDays } from '../wallet/cards.ts';

/** What someone chose for one event or task, instead of the usual. */
export type Own =
  /** Minutes before an event starts, as often as someone likes. Empty for no reminder. */
  | { before: number[] }
  /** A moment to be reminded of a task. */
  | { day: string; time: string };

export interface ReminderSettings {
  on: boolean;
  /** Minutes before an event starts. Whole days also go for events without a time. */
  before: number[];
  /** When the message about the day comes, 'HH:MM'. */
  morning: string | null;
  /** The same about tomorrow. */
  evening: string | null;
  payments: boolean;
  /** To-dos and events of your businesses. */
  business: boolean;
  /** Whether a locked screen shows what it is about. */
  show: boolean;
  /** A day on which nothing comes at all. */
  quiet: string | null;
  own: Record<string, Own>;
}
export const usual: ReminderSettings = { on: false, before: [30], morning: '08:30', evening: null, payments: true, business: true, show: true, quiet: null, own: {} };

export interface Reminder { id: string; at: number; title: string; body: string; url: string }

/** iPhones keep 64 at most. */
const most = 50;
const ahead = 30;
export const aDay = 24 * 60;
/** Days before, a reminder comes when there is time to do something about it. */
export const dayTime = '18:00';
const longest = 14;
/** How many days before a partner's birthday this phone says so. */
const presentDays = [14, 3, 1];

/** The days that have to be loaded, from and to. */
export const reach = (today: string): [string, string] => [today, addDays(today, ahead + longest)];

const moment = (day: string, time: string) => {
  const d = fromDay(day);
  const [h, m] = time.split(':').map(Number);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime();
};

const count = (n: number, word: string) => (n ? [`${n} ${word}${n === 1 ? '' : 's'}`] : []);
const joined = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]);

export const beforeLabel = (minutes: number) => (minutes === 0 ? 'At the start' : minutes === 7 * aDay ? '1 week before' : minutes % aDay === 0 ? `${minutes / aDay} day${minutes === aDay ? '' : 's'} before` : minutes % 60 ? `${minutes} minutes before` : `${minutes / 60} hour${minutes === 60 ? '' : 's'} before`);

/** Says which business something is for, if there are more. */
const nameOf = (e: Entry) => (e.source.kind === 'todo' || (e.business && e.tag) ? [e.tag?.name, e.title].filter(Boolean).join(': ') : e.title);

/** One message about a whole day. A day without anything stays quiet. */
function summary(entries: Entry[], day: string, show: boolean, soon: string[] = []): string | null {
  const list = onDay(entries, day);
  if (!list.length && !soon.length) return null;
  if (!show) {
    const of = (...kinds: Entry['source']['kind'][]) => list.filter((e) => kinds.includes(e.source.kind)).length;
    return joined([...count(of('event', 'birthday'), 'event'), ...count(of('task', 'reminder', 'todo') + soon.length, 'to-do'), ...count(of('money'), 'payment')]);
  }
  const start = (e: Entry) => (e.from === day && e.time ? e.time.slice(0, 5) : '');
  const lines = [...[...list].sort((a, b) => (start(a) || '99').localeCompare(start(b) || '99')).map((e) => [start(e), nameOf(e)].filter(Boolean).join(' ')), ...soon];
  return [...lines.slice(0, 5), ...(lines.length > 5 ? [`and ${lines.length - 5} more`] : [])].join('\n');
}

/** Everything this phone should say in the coming weeks, soonest first. */
export function remindersFrom(data: { events: HouseEvent[]; tasks: Task[]; notes: HouseholdNote[]; money: MoneyItem[]; businesses?: Business[]; people?: Person[]; cards?: WalletCard[] }, me: string, settings: ReminderSettings, now: number): Reminder[] {
  if (!settings.on) return [];
  const { before, morning, evening, show, own, quiet } = settings;
  const today = toDay(new Date(now));
  const [from, to] = reach(today);
  const out = data.money.filter((m) => m.direction === 'out');
  // What is only the other's stays with them.
  const entries = entriesBetween({ ...data, tags: [], money: settings.payments ? out : [] }, from, to, '')
    .filter((e) => e.source.kind === 'money' || !e.person || e.person === me);
  const all = data.businesses ?? [];
  const active = settings.business ? activeOnes(all) : [];
  entries.push(...businessEntries(all, active, from, to).map((e) => ({ ...e, business: true })));
  const list: Reminder[] = [];
  const add = (id: string, at: number, title: string, body: string, url: string) => { if (at > now && toDay(new Date(at)) !== quiet) list.push({ id, at, title, body, url }); };

  const todos = activeOnes(all).flatMap((b) => b.business_tasks.filter((t) => !t.completed_at));
  for (const entry of entries) {
    const { source, from: day } = entry;
    // In time for a present. Your own needs no reminder.
    if (source.kind === 'birthday' && source.id !== me) {
      for (const days of presentDays) add(`birthday:${source.id}:${day}:${days}`, moment(addDays(day, -days), evening ?? dayTime), show ? entry.title : 'Something is coming up', days === 1 ? 'Tomorrow' : `In ${days} days. Flow has ideas if you’d like some.`, '/calendar');
    }
    if (source.kind !== 'event') continue;
    const title = nameOf(entry);
    const { id, start_time, place } = source.event;
    const mine = own[id];
    const time = start_time?.slice(0, 5);
    const undone = [...data.tasks, ...todos].filter((t) => t.event_id === id).map((t) => t.title);
    for (const minutes of mine && 'before' in mine ? mine.before : before) {
      const days = minutes / aDay;
      const early = minutes > 0 && Number.isInteger(days);
      // Without a time, only days before make sense.
      if (!early && !time) continue;
      const at = early ? moment(addDays(day, -days), evening ?? dayTime) : moment(day, time!) - minutes * 60_000;
      const when = !early ? [`At ${time}`, minutes ? `in ${beforeLabel(minutes).replace(' before', '')}` : ''].filter(Boolean).join(', ')
        : (days === 1 ? 'Tomorrow' : `${days === 7 ? 'In a week' : `In ${days} days`}, ${dayLabel(day, addDays(day, -days))}`) + (time ? ` at ${time}` : '');
      const lines = [when, place, undone.length ? `Still to do: ${undone.join(', ')}` : ''];
      add(`event:${id}:${day}:${minutes}`, at, show ? title : 'Something is coming up', show ? lines.filter(Boolean).join('\n') : when, entry.business ? '/business/calendar' : '/calendar');
    }
  }
  for (const { id, title, page } of [...data.tasks.map((t) => ({ ...t, page: '/household/tasks' })), ...todos.map((t) => ({ ...t, page: '/business' }))]) {
    const mine = own[id];
    if (mine && 'day' in mine) add(`task:${id}`, moment(mine.day, mine.time), show ? title : 'A reminder you set', 'You asked to be reminded.', page);
  }
  // Something that runs out, in time to renew it. The other's is up to them.
  for (const card of (data.cards ?? []).filter((c) => c.user_id === me && c.expires_on)) {
    for (const days of warnDays(card.kind)) add(`card:${card.id}:${card.expires_on}:${days}`, moment(addDays(card.expires_on!, -days), dayTime), show ? card.title : 'Something runs out soon', show ? `Runs out in ${days} days, ${dayLabel(card.expires_on!, addDays(card.expires_on!, -days))}. Time to renew it?` : `In ${days} days.`, '/wallet');
  }
  // The day itself is late for something that takes months, so it is also said when it turns red.
  const turning = todos.filter((t) => active.some((b) => b.id === t.business_id)).flatMap((t) => { const day = redOn(t); return day ? [{ day, text: `${t.title}, due ${dayLabel(t.due_on!, day)}` }] : []; });
  for (let day = from; daysBetween(from, day) <= ahead; day = addDays(day, 1)) {
    if (morning) { const text = summary(entries, day, show, turning.filter((t) => t.day === day).map((t) => t.text)); if (text) add(`morning:${day}`, moment(day, morning), 'Today', text, '/home'); }
    if (evening) { const next = addDays(day, 1); const text = summary(entries, next, show); if (text) add(`evening:${day}`, moment(day, evening), 'Tomorrow', text, '/calendar'); }
  }
  return list.sort((a, b) => a.at - b.at).slice(0, most);
}
