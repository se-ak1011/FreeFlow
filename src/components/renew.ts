import type { Placed } from '../lib/types.ts';
import type { PageKey } from './templates.ts';

/** Cards that went into another one, or, with null, left for a tab of their own. Pages arranged before still have them. */
const moved: Partial<Record<PageKey, Record<string, string | null>>> = {
  // Business and Tax pot are one now.
  start: { tax: 'business' },
  home: { write: 'journal', reminders: 'tasks', pot: 'business', info: 'codes', interpreter: 'bridge', conversations: 'bridge' },
  us: { interpreter: 'bridge', conversations: 'bridge' },
  household: { reminders: 'tasks', events: null, money: null, notes: null, info: 'codes', kids: null },
  me: { write: 'journal', reflections: 'mood', notes: null },
  money: { wishes: 'targets', subscriptions: 'where', bills: 'where', categories: 'where', next: null },
  future: { wishes: 'targets' },
  // What to arrange for later moved to Settings.
  generations: { wishes: 'targets', estate: null, steps: null },
  business: { energy: null, pot: null, receipts: null },
  tax: { income: null, todos: null },
};
/** New cards for such pages, at the end. */
const added: Partial<Record<PageKey, string[]>> = { money: ['targets', 'pots'], me: ['energy'] };

/** Brings a page that was arranged with an earlier version up to date, and leaves others alone. */
export function renew(page: PageKey, cards: Placed[]): Placed[] {
  const old = moved[page] ?? {};
  if (!cards.some((c) => c.id in old)) return cards;
  const result: Placed[] = [];
  for (const card of [...cards, ...(added[page] ?? []).map((id): Placed => ({ id }))]) {
    const id = card.id in old ? old[card.id] : card.id;
    if (id && !result.some((c) => c.id === id)) result.push(id === card.id ? card : { id, ...(card.wide && { wide: true }), ...(card.folded && { folded: true }) });
  }
  return result;
}
