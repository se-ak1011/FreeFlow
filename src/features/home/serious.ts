import { dayLabel, daysBetween, today } from '../../lib/dates.ts';
import type { Task } from '../../lib/types.ts';

type Weighed = Pick<Task, 'title' | 'due_on'> & { serious?: boolean | null; let_go?: boolean };
/** Words of things that cost money or worse when they are late. */
const heavy = /\b(tax(es)?|hmrc|vat|self[- ]assessment|court|tribunal|penalt(y|ies)|bailiffs?|fines|(parking|speeding|pay (the|a|my|our)) (fine|ticket)|mortgage|(pay|send) (the |my |our )?rent|insurance|passports?|visa|licen[cs]e|final (notice|demand|reminder)|overdue|deadline|council tax|universal credit|pip form)\b/i;
const mot = /\bMOT\b/;

/** Whether there is trouble if it is late: what someone said about it, and otherwise what it sounds like. */
export const isSerious = (t: Weighed) => !t.let_go && (t.serious ?? (heavy.test(t.title) || mot.test(t.title)));

/** Has to be done by a day, whenever that suits. It isn't part of the day by itself: it is in a banner until someone adds it. */
export const isDeadline = (t: Weighed) => Boolean(t.due_on) && isSerious(t);

/** From a month before it is said on Home, quietly, and from a week before in colour. */
const before = { far: 31, coming: 7 };
export type Alarm = 'far' | 'coming' | 'now' | 'late';
/** Whether it has to be said by now, and how. The day before counts as now: that is when something can still be done. */
export function alarmOf(t: Weighed, now = today()): Alarm | null {
  if (!isDeadline(t)) return null;
  const left = daysBetween(now, t.due_on!);
  return left < 0 ? 'late' : left <= 1 ? 'now' : left <= before.coming ? 'coming' : left <= before.far ? 'far' : null;
}

/** The same in a word or two, for one line. */
export function alarmShort(due_on: string, now = today()): string {
  const left = daysBetween(now, due_on);
  return left < 0 ? `${left === -1 ? '1 day' : `${-left} days`} late` : left === 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`;
}
export function alarmText(due_on: string, now = today()): string {
  const left = daysBetween(now, due_on);
  if (left < 0) return `${left === -1 ? '1 day' : `${-left} days`} late. It can still be put right: start with this one.`;
  if (left === 0) return 'Due today.';
  return left === 1 ? 'Due tomorrow.' : `${left} days left, until ${dayLabel(due_on, now).replace(/ \d{4}$/, '')}.`;
}
