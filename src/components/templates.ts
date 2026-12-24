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

/** The first of each is how the page is until someone changes it. */
export const pageTemplates: Record<Area, PageTemplate[]> = {
  home: [
    { label: 'Overview', cards: [{ id: 'piles', chart: 'piles' }, ...open('energy', 'tasks', 'events', 'shopping', 'notes', 'business', 'pot', 'money', 'checkin', 'mood')] },
    { label: 'Just today', cards: [...open('energy'), ...wide('tasks', 'events'), ...open('reminders', 'notes')] },
    { label: 'Calm', cards: [{ id: 'piles', chart: 'piles' }, ...open('energy'), ...folded('tasks', 'events', 'shopping', 'notes', 'mood')] },
    { label: 'Work first', needs: 'business', cards: [...open('energy', 'business', 'pot'), ...wide('tasks'), ...open('events', 'notes'), ...folded('shopping', 'money')] },
  ],
  household: [
    { label: 'Overview', cards: open('tasks', 'shopping', 'reminders', 'events', 'info', 'money') },
    { label: 'Errands', cards: [...wide('shopping', 'tasks'), ...open('reminders', 'notes')] },
    { label: 'Planner', cards: [...wide('events'), ...open('tasks', 'reminders'), ...folded('shopping', 'info', 'money')] },
    { label: 'Calm', cards: [...wide('tasks'), ...folded('shopping', 'events', 'reminders', 'info')] },
  ],
  us: [
    { label: 'Overview', cards: [...open('interpreter', 'checkin', 'conversations', 'profiles'), ...wide('goals')] },
    { label: 'Check in', cards: [...wide('checkin', 'goals'), ...open('conversations', 'profiles'), ...folded('interpreter')] },
    { label: 'Talk it out', cards: [...open('interpreter'), ...wide('conversations'), ...open('checkin', 'profiles')] },
    { label: 'Calm', cards: [...wide('checkin'), ...folded('interpreter', 'conversations', 'goals', 'profiles')] },
  ],
  money: [
    { label: 'Overview', cards: open('month', 'subscriptions', 'bills', 'income', 'next', 'categories') },
    { label: 'Due next', cards: [...wide('next'), ...open('month', 'bills', 'subscriptions'), ...folded('income')] },
    { label: 'Big picture', cards: [...open('month', 'categories'), ...folded('bills', 'subscriptions', 'income', 'next')] },
    { label: 'Calm', cards: [...open('month'), ...folded('next', 'bills', 'subscriptions', 'income')] },
  ],
  me: [
    { label: 'Overview', cards: open('mood', 'write', 'journal', 'reflections', 'insights', 'notes') },
    { label: 'Feelings', cards: [...open('mood'), ...wide('reflections', 'insights'), ...folded('write', 'journal')] },
    { label: 'Writing', cards: [...open('write'), ...wide('journal'), ...open('notes', 'reflections'), ...folded('mood')] },
    { label: 'Calm', cards: [...open('mood'), ...folded('write', 'journal', 'notes')] },
  ],
  energy: [
    { label: 'Overview', cards: open('energy', 'tag', 'symptoms', 'days') },
    { label: 'Just today', cards: [...open('energy'), ...folded('tag', 'symptoms', 'days')] },
    { label: 'Patterns', cards: [...open('days', 'symptoms', 'energy'), ...folded('tag')] },
  ],
  business: [
    { label: 'Overview', cards: open('about', 'energy', 'income', 'todos', 'pot') },
    { label: 'To-dos first', cards: [...open('energy'), ...wide('todos'), ...open('income', 'pot'), ...folded('about')] },
    { label: 'Money first', cards: [...open('pot', 'income', 'receipts'), ...folded('todos', 'energy', 'about')] },
    { label: 'Calm', cards: [...wide('todos'), ...folded('energy', 'income', 'pot', 'about')] },
  ],
  tax: [
    { label: 'Overview', cards: open('tax', 'receipts', 'income') },
    { label: 'Receipts first', cards: [...open('receipts'), ...wide('income'), ...folded('tax')] },
    { label: 'Just the pot', cards: [...open('tax'), ...folded('income', 'receipts')] },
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
  tasks: 'violet', todos: 'violet', goals: 'violet', subscriptions: 'violet', shopping: 'lilac', pot: 'lilac', bills: 'lilac', profiles: 'lilac', reflections: 'lilac',
  events: 'periwinkle', income: 'periwinkle', conversations: 'periwinkle', reminders: 'aubergine', business: 'aubergine', insights: 'aubergine',
  notes: 'plum', checkin: 'plum', money: 'indigo', info: 'indigo', journal: 'indigo', next: 'indigo',
};
