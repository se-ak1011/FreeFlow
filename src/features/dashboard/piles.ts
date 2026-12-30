import { addDays, daysBetween, today } from '../../lib/dates.ts';
import type { Business, Bridge, CheckIn, Goal, HouseholdNote, MoneyItem, ShoppingList, Submission, Task } from '../../lib/types.ts';
import { todoUrgency } from '../business/limits.ts';
import { paymentsBetween } from '../money/schedule.ts';
import type { Urgency } from '../../theme.ts';
import { dayText, urgencyNow, waits } from '../home/limits.ts';
import { isDeadline } from '../home/serious.ts';
import { bridgeStage } from '../us/bridge.ts';
import { stageOf } from '../us/status.ts';

export type PileArea = 'household' | 'us' | 'money' | 'business';
/** Something that waits for you. `tick` says how to finish it, if one tap can. */
export interface Waiting {
  id: string;
  area: PileArea;
  title: string;
  due: string | null;
  late: boolean;
  /** Of a to-do: its day, in words. */
  when?: string;
  note?: string;
  /** Of a task or a to-do. */
  urgency?: Urgency;
  tick?: 'task' | 'reminder' | 'step' | 'todo';
}
export interface PileSource {
  tasks: Task[]; notes: HouseholdNote[]; lists: ShoppingList[]; goals: Goal[]; checkIns: CheckIn[]; submissions: Submission[];
  bridges: Bridge[]; money: MoneyItem[]; businesses: Business[];
}

/** What is piling up in each part of life, most urgent first. Things that belong to your partner alone are left out. */
export function collectPiles(from: PileSource, me: string, now = today()): Waiting[] {
  const mine = (person: string | null) => !person || person === me;
  const late = (due: string | null) => Boolean(due && due < now);
  /** Only a deadline can be late. The rest of the to-dos is simply still there. */
  const missed = (t: Parameters<typeof isDeadline>[0]) => isDeadline(t) && late(t.due_on);
  const all: Waiting[] = [];
  for (const t of from.tasks) if (!t.completed_at && mine(t.assigned_to) && !waits(t, now)) all.push({ id: t.id, area: 'household', title: t.title, due: t.due_on, when: dayText(t, now), late: missed(t), urgency: urgencyNow(t, now), tick: 'task' });
  for (const n of from.notes) {
    if (n.kind === 'reminder' && !n.done_at && n.remind_on! <= addDays(now, 7)) all.push({ id: n.id, area: 'household', title: n.title, due: n.remind_on, late: late(n.remind_on), tick: 'reminder' });
  }
  for (const l of from.lists) {
    const count = l.shopping_items.filter((i) => !i.purchased_at).length;
    if (count) all.push({ id: l.id, area: 'household', title: l.name, note: `${count} to buy`, due: null, late: false });
  }
  for (const g of from.goals) {
    if (g.status !== 'active') continue;
    for (const s of g.goal_commitments) if (!s.done_at && mine(s.assigned_to)) all.push({ id: s.id, area: 'us', title: s.body, note: `For ${g.title}`, due: null, late: false, tick: 'step' });
  }
  const checkIn = from.checkIns[0];
  if (checkIn && stageOf(checkIn.id, from.submissions, me) === 'answer') all.push({ id: checkIn.id, area: 'us', title: 'Answer the check-in', due: null, late: false });
  for (const b of from.bridges) if (bridgeStage(b, me) === 'write') all.push({ id: b.id, area: 'us', title: b.topic, note: 'Write your side of the bridge', due: null, late: false });
  for (const { item, day } of paymentsBetween(from.money.filter((i) => i.direction === 'out' && mine(i.paid_by)), now, addDays(now, 7))) {
    all.push({ id: `${item.id}${day}`, area: 'money', title: `Pay ${item.title}`, due: day, late: false });
  }
  for (const b of from.businesses) {
    if (b.stage !== 'paused') for (const t of b.business_tasks) if (!t.completed_at && !waits(t, now)) all.push({ id: t.id, area: 'business', title: t.title, note: b.name, due: t.due_on, when: t.due_on ? dayText(t, now) : undefined, late: missed(t), urgency: todoUrgency(t, now), tick: 'todo' });
    for (const e of b.business_entries) {
      if (e.needs_review) all.push({ id: e.id, area: 'business', title: `Check the receipt from ${e.title}`, note: b.name, due: null, late: false });
      // A month is the usual time to pay an invoice.
      if (e.direction === 'in' && !e.paid) all.push({ id: e.id, area: 'business', title: `${e.title} still has to pay you`, note: b.name, due: null, late: daysBetween(e.happened_on, now) > 30 });
    }
  }
  const rank = (w: Waiting) => (w.urgency === 'red' ? 1 : w.urgency === 'orange' ? 2 : 3);
  return all.sort((a, b) => Number(b.late) - Number(a.late) || rank(a) - rank(b) || (a.due ?? '9999').localeCompare(b.due ?? '9999'));
}
