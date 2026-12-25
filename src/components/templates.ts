import type { Placed } from '../lib/types.ts';
import type { Area, Tone } from '../theme.ts';

/** A ready-made page: which cards, in what order, how wide and which are folded up. */
export interface PageTemplate {
  label: string;
  cards: Placed[];
  /** Only offered when this card is possible, such as those of a tab someone has to switch on. */
  needs?: string;
}

const open = (...ids: string[]): Placed[] => ids.map((id) => ({ id }));
const wide = (...ids: string[]): Placed[] => ids.map((id) => ({ id, wide: true }));
const folded = (...ids: string[]): Placed[] => ids.map((id) => ({ id, wide: true, folded: true }));

/** Pages that can be arranged. Money has three. `start` is Home with a line or note for each space, `home` your own mix of cards. */
export type PageKey = Exclude<Area, 'calendar'> | 'future' | 'generations' | 'start';

/** The first of each is how the page is until someone changes it. */
export const pageTemplates: Record<PageKey, PageTemplate[]> = {
  start: [
    { label: 'Everything', cards: folded('household', 'calendar', 'clock', 'us', 'money', 'me', 'business', 'tax') },
    { label: 'Me first', cards: folded('me', 'calendar', 'clock', 'household', 'us', 'money', 'business', 'tax') },
    { label: 'With my chart', cards: [{ id: 'piles', chart: 'piles' }, ...folded('household', 'calendar', 'clock', 'us', 'money', 'me', 'business', 'tax')] },
  ],
  home: [
    { label: 'Overview', cards: [{ id: 'piles', chart: 'piles' }, ...open('energy', 'events', 'tasks', 'shopping', 'notes', 'business', 'money', 'checkin', 'mood')] },
    { label: 'Just today', cards: [...open('energy', 'events'), ...wide('tasks'), ...folded('notes')] },
    { label: 'Calm', cards: [{ id: 'piles', chart: 'piles' }, ...open('energy'), ...folded('events', 'tasks', 'shopping', 'notes', 'mood')] },
    { label: 'Work first', needs: 'business', cards: [...open('energy', 'business', 'tasks', 'events'), ...folded('notes', 'shopping', 'money')] },
  ],
  household: [
    { label: 'Overview', cards: [...open('tasks', 'shopping'), ...wide('codes', 'kids')] },
    { label: 'Errands', cards: [...wide('shopping', 'tasks'), ...folded('codes', 'kids')] },
    { label: 'Calm', cards: [...wide('tasks'), ...folded('kids', 'shopping', 'codes')] },
  ],
  us: [
    { label: 'Overview', cards: [...open('interpreter', 'checkin', 'conversations', 'profiles'), ...wide('goals')] },
    { label: 'Check in', cards: [...wide('checkin', 'goals'), ...open('conversations', 'profiles'), ...folded('interpreter')] },
    { label: 'Talk it out', cards: [...open('interpreter'), ...wide('conversations'), ...open('checkin', 'profiles')] },
    { label: 'Calm', cards: [...wide('checkin'), ...folded('interpreter', 'conversations', 'goals', 'profiles')] },
  ],
  money: [
    { label: 'Overview', cards: open('month', 'wishes', 'where', 'income', 'pots') },
    { label: 'What we have', cards: [...open('pots', 'month'), ...folded('wishes', 'where', 'income')] },
    { label: 'Calm', cards: [...open('month'), ...folded('wishes', 'where', 'income', 'pots')] },
  ],
  future: [
    { label: 'Overview', cards: open('wishes', 'targets', 'outlook', 'enough', 'ideas') },
    { label: 'Savings first', cards: [...open('targets', 'wishes'), ...folded('ideas', 'outlook', 'enough')] },
    { label: 'Calm', cards: [...open('wishes'), ...folded('targets', 'outlook', 'enough', 'ideas')] },
  ],
  generations: [
    { label: 'Overview', cards: open('children', 'wishes', 'estate', 'steps') },
    { label: 'To arrange', cards: [...open('steps', 'children'), ...folded('wishes', 'estate')] },
    { label: 'Calm', cards: [...open('children'), ...folded('wishes', 'estate', 'steps')] },
  ],
  me: [
    { label: 'Overview', cards: open('energy', 'mood', 'journal', 'insights') },
    { label: 'Writing', cards: [...open('journal'), ...wide('insights'), ...folded('mood', 'energy')] },
    { label: 'Calm', cards: [...open('energy', 'mood'), ...folded('journal', 'insights')] },
  ],
  business: [
    { label: 'Overview', cards: open('about', 'income', 'todos', 'photos') },
    { label: 'To-dos first', cards: [...wide('todos'), ...folded('income', 'photos', 'about')] },
    { label: 'Money first', cards: [...wide('income', 'todos'), ...folded('photos', 'about')] },
  ],
  tax: [
    { label: 'Overview', cards: open('tax', 'receipts') },
    { label: 'Receipts first', cards: open('receipts', 'tax') },
    { label: 'Just the pot', cards: [...open('tax'), ...folded('receipts')] },
  ],
};

/** The page after choosing a template. Colours and charts someone chose for a card stay with it. */
export const fromTemplate = (now: Placed[], template: PageTemplate): Placed[] => template.cards.map((card) => {
  const old = now.find((c) => c.id === card.id);
  const chart = old?.chart ?? card.chart;
  return { ...card, ...(chart && { chart }), ...(old?.tone && { tone: old.tone }) };
});

/** Whether a page is still as the template made it, looking only at cards that can be seen and widths that matter. */
export function follows(now: Placed[], template: PageTemplate, seen: (id: string) => boolean, full: (id: string) => boolean): boolean {
  const shape = (cards: Placed[]) => cards.filter((c) => seen(c.id)).map((c) => `${c.id}${c.folded ? ' folded' : ''}${c.wide || full(c.id) ? ' wide' : ''}`).join();
  return shape(now) === shape(template.cards);
}

/** The colour each card has of its own, for drawings of a page. */
export const cardTones: Record<string, Tone> = {
  tasks: 'violet', todos: 'violet', goals: 'violet', where: 'violet', targets: 'violet', shopping: 'lilac', profiles: 'lilac', children: 'lilac', kids: 'lilac', wishes: 'lilac', photos: 'lilac',
  events: 'periwinkle', income: 'periwinkle', conversations: 'periwinkle', steps: 'periwinkle', business: 'aubergine', insights: 'aubergine', ideas: 'aubergine',
  household: 'violet', calendar: 'periwinkle', us: 'plum', me: 'lilac', tax: 'indigo',
  notes: 'plum', checkin: 'plum', money: 'indigo', codes: 'indigo', clock: 'lilac', journal: 'indigo', pots: 'indigo',
};
