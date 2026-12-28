import { dayLabel, today } from '../../lib/dates.ts';
import { pounds } from '../../lib/money.ts';
import type { Business, EventRepeat, FlowAction, ShoppingList, SnapItem } from '../../lib/types.ts';
import { expenseCategories } from '../business/content.ts';
import { setAside } from '../business/tax.ts';
import { refsOf, stepFrom, type Ids, type Kind, type Step } from '../flow/steps.ts';
import { inCategories, outCategories } from '../money/content.ts';

/** Something from a photo that may go in the app. `on`: it goes in. */
export type Draft = SnapItem & { on: boolean };
/** A business someone can add to. */
export interface Shop { id: string; name: string; tax_rate: number }

export const kindLabels: Record<SnapItem['kind'], string> = { event: 'Calendar', task: 'To-do', bill: 'To pay', income: 'Money in', shopping: 'Shopping', todo: 'To-do', earned: 'Money in', spent: 'Expense' };
export const kindIcons = { event: 'calendar', task: 'check-square', bill: 'credit-card', income: 'arrow-down-left', shopping: 'shopping-cart', todo: 'briefcase', earned: 'arrow-down-left', spent: 'file-text' } as const;

const isDay = (day: string | null): day is string => /^\d{4}-\d{2}-\d{2}$/.test(day ?? '') && !Number.isNaN(Date.parse(day!));
const eventRepeats: EventRepeat[] = ['once', 'weekly', 'monthly', 'yearly'];

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const shopOf = (d: SnapItem, shops: Shop[]) => shops.find((s) => d.business && same(s.name, d.business));
export const isMoney = (d: SnapItem) => d.kind === 'bill' || d.kind === 'income' || d.kind === 'earned' || d.kind === 'spent';
const ofShop = (d: SnapItem) => d.kind === 'earned' || d.kind === 'spent';
const pick = (category: string | null, from: { value: string }[]) => (from.some((c) => c.value === category) ? category! : 'other');

/** What is missing before it can go in, for the person to fill in. */
export function lacks(d: SnapItem, now = today()): string | null {
  if (!d.title.trim()) return 'Give it a name';
  if (d.kind === 'event' && !isDay(d.day)) return 'Which day is it?';
  if (d.kind === 'event' && d.day! < now) return 'That day is over';
  if (isMoney(d) && !(Number(d.amount) > 0)) return 'How much is it?';
  if (ofShop(d) && !d.business) return 'Which business is it for?';
  return null;
}

/** Everything goes in unless something is missing: that waits until it is filled in. */
export const draftsFrom = (items: SnapItem[], shops: Shop[], now = today()): Draft[] => items.slice(0, 30).filter((i) => i.kind !== 'spent' || shops.length).map((i) => {
  // Only names of businesses that are there. With one, there is nothing to ask.
  const business = shopOf(i, shops)?.name ?? (shops.length === 1 && (ofShop(i) || i.kind === 'todo') ? shops[0].name : null);
  // Nobody has a business: what is for one is just theirs. What was spent has nowhere to go.
  const kind = shops.length ? i.kind : i.kind === 'earned' ? 'income' : i.kind === 'todo' ? 'task' : i.kind;
  const next = { ...i, kind, business, title: i.title.trim().slice(0, 200) };
  return { ...next, on: !lacks(next, now) };
});

/** Under the name: where it goes, and when. */
export function inShort(d: SnapItem, shops: Shop[], now = today()): string {
  const day = isDay(d.day) ? dayLabel(d.day, now) : null;
  const late = day && d.day! < now;
  const shop = shopOf(d, shops);
  const worth = Number(d.amount) > 0 && pounds(d.amount!);
  const words = d.kind === 'income' ? [worth, day] : d.kind === 'spent' ? [worth, day, d.unsure && 'to check'] : d.kind === 'earned' ? [worth, d.paid === false ? 'not paid yet' : day, worth && shop && `${pounds(setAside(d.amount!, shop.tax_rate))} of it for the tax pot`]
    : d.kind === 'event' ? [day, d.time && (d.until && d.until > d.time ? `${d.time} to ${d.until}` : d.time)]
    : d.kind === 'bill' ? [worth, day && (late ? `was due ${day}` : day)] : d.kind === 'shopping' ? [] : [day && (late ? `was due ${day}` : `by ${day}`)];
  const again = { weekly: 'every week', monthly: 'every month', quarterly: 'every 3 months', yearly: 'every year' };
  return [shop && !(d.kind === 'task') ? `${shop.name}: ${kindLabels[d.kind].toLowerCase()}` : kindLabels[d.kind], ...words, d.repeats && d.repeats !== 'once' && (d.kind === 'bill' || d.kind === 'income' || d.kind === 'event') && again[d.repeats]].filter(Boolean).join(', ');
}

/** What has to happen to put it in. Null if something is missing. With a housemate, what someone photographs is their own. */
export function stepOf(d: SnapItem, { ids, lists, shops }: { ids: Ids; lists: ShoppingList[]; shops: Shop[] }, now = today()): Step | null {
  if (lacks(d, now)) return null;
  // What should have been done already is for today.
  const day = isDay(d.day) ? (d.day < now ? now : d.day) : null;
  const title = d.title.trim();
  const add = (kind: Kind, table: string, values: Step['values']): Step => ({ does: 'add', kind, title, detail: inShort(d, shops, now), table, state: 'open', now: true, id: null, before: null, values });
  const shop = shopOf(d, shops);
  // Money that came in or was spent keeps its own day, also when that is over: what is in the account is counted from there.
  const real = isDay(d.day) ? d.day : now;
  if (isMoney(d)) {
    const amount = Math.round(d.amount! * 100) / 100;
    if (ofShop(d)) {
      if (!shop) return null;
      const earned = d.kind === 'earned';
      return add(d.kind as Kind, 'business_entries', {
        business_id: shop.id, direction: earned ? 'in' : 'out', title, amount, happened_on: earned || real <= now ? real : now, category: earned ? 'sales' : pick(d.category, expenseCategories), paid: earned ? d.paid !== false : true,
        tax_rate: earned ? shop.tax_rate : 0, business_share: earned ? 100 : Math.min(100, Math.max(0, Math.round(d.share ?? 100))), receipt_path: null, needs_review: !earned && (d.unsure || !isDay(d.day) || real > now),
      });
    }
    const paid_by = d.kind === 'income' && !ids.own && ids.partner ? (d.who === 'partner' ? ids.partner.id : ids.me) : null;
    return add(d.kind as Kind, 'money_items', { relationship_id: ids.own ?? ids.relationshipId, direction: d.kind === 'bill' ? 'out' : 'in', title, amount, category: pick(d.category, d.kind === 'bill' ? outCategories : inCategories), repeats: d.repeats ?? 'once', starts_on: d.kind === 'bill' ? day ?? now : real, ends_on: null, paid_by,
      // A bill on paper usually waits for someone to pay it. One that comes back mostly goes by itself.
      ...(d.kind === 'bill' && { by_hand: !(d.auto ?? (d.repeats ?? 'once') !== 'once') }) });
  }
  // The calendar of a business is its own.
  if (d.kind === 'event' && shop) {
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(d.time ?? '') ? d.time : null;
    return add('event', 'business_events', { business_id: shop.id, title, description: (d.details ?? '').trim().slice(0, 1000), event_date: day, start_time: time, end_time: time && d.until && d.until >= time ? d.until : null, repeats: d.repeats && (eventRepeats as string[]).includes(d.repeats) ? d.repeats : 'once' });
  }
  const refs = refsOf({ home: { tasks: [], lists, notes: [], events: [], routine: [], meals: [] }, business: { businesses: shop ? [{ ...shop, owner_id: ids.me, business_tasks: [] } as unknown as Business] : [], me: ids.me } }, now);
  const action: FlowAction = {
    does: 'add', kind: d.kind as FlowAction['kind'], ref: null, title: d.title, details: d.details, day, time: d.time, until: d.until, days: null, who: ids.own ? 'reader' : null,
    repeats: d.repeats && (eventRepeats as string[]).includes(d.repeats) ? d.repeats as EventRepeat : null, urgency: null, clear: [], meal: null, items: [], easy: null, sure: true,
  };
  // Without a business it is an ordinary to-do.
  return stepFrom(action, refs, ids, now) ?? (d.kind === 'todo' ? stepFrom({ ...action, kind: 'task' }, refs, ids, now) : null);
}
