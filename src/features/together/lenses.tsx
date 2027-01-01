import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import type { IconName } from '@/components/ui';
import { useCouple, useMine } from '@/features/account/session';
import { put } from '@/features/add/save';
import { understand, type Kind } from '@/features/add/sort';
import { useLists, useMoney, usePots, useQuickNotes } from '@/features/dashboard/data';
import { useFridge } from '@/features/fridge/api';
import { muchOf } from '@/features/fridge/fridge';
import { low } from '@/features/fridge/kitchen';
import { FoodSheet } from '@/features/fridge/sheets';
import { setPurchased, showPurchased } from '@/features/home/api';
import { useMeals, saveMeal } from '@/features/meals/api';
import { mealName } from '@/features/meals/plan';
import { MealSheet, newMeal } from '@/features/meals/sheets';
import { saveMoneyItem, savePaid, type MoneyDraft, type PotDraft } from '@/features/money/api';
import { useMoneyNow } from '@/features/money/current';
import { MoneySheet } from '@/features/money/money-sheet';
import { newPot, PotSheet } from '@/features/money/pot-sheet';
import { monthRange, paymentsBetween } from '@/features/money/schedule';
import { leftOver, targetText } from '@/features/money/targets';
import { saveQuickNote, type NoteValues } from '@/features/notes/api';
import { QuickNoteSheet } from '@/features/notes/quick-note';
import { mark } from '@/lib/data';
import { addDays, dayLabel, daysBetween, fromDay, monthLabel, today } from '@/lib/dates';
import { parseAmount, pounds, sum } from '@/lib/money';
import type { FridgeItem, Meal } from '@/lib/types';
import type { Tone } from './colours';
import { iconOf } from './icons';
import type { Ring } from './stage';

export type LensId = 'money' | 'kitchen' | 'notes';
export interface Line { text: string; size: number; tone?: Tone | 'ink'; heading?: boolean }
/** Something on a ring that isn't a clock. `part`: of the month or the week, from nothing, and halfway is fine. */
export interface Thing {
  id: string; ring: string; part: number; title: string; icon: IconName; sub: string; /** How much of it there is. */ thick?: number; /** In the list, in front of it. */ when?: string;
  /** A whole piece of the ring, from the top: how far something got. */ share?: number;
  press: () => void; /** Ticks it off. */ check?: () => void; checkName?: string; /** To another part. Without it, it stays. */ move?: (part: number) => Promise<unknown>; next?: boolean;
}
export interface Figure { label: string; value: string; ring?: string; press?: () => void }
type Undo = (() => Promise<unknown>) | null;
/** What the same rings show when it isn't the day. */
export interface Lens {
  title: string; rings: Ring[]; parts: number; /** Where today is. */ on: number; label: (part: number) => string; name: (part: number) => string; /** A time or a day means nothing here. */ loose?: boolean;
  things: (front: string[]) => Thing[]; middle: (front: string[], part: number, here: Thing[]) => Line[]; press?: (front: string[]) => void;
  figures: Figure[]; empty: string; sheet: ReactNode;
  /** What someone writes at a place on a ring. `start` opens something of its own instead. */
  add?: { hint: (ring: string) => string; /** What it still needs, said to them. */ missing?: (text: string, ring: string) => string | null; start?: (ring: string, part: number) => boolean; save: (text: string, part: number, ring: string) => Promise<Undo> };
  /** What the line at the bottom is about. */ aim: Kind;
}

const nth = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const short = (n: number) => (Math.abs(n) >= 1000 ? `£${Math.round(n).toLocaleString('en-GB')}` : pounds(Math.round(n)));
const spread = (i: number, of: number, parts: number) => ((i + 0.5) * parts) / Math.max(1, of) - 0.5;
/** The month that it is, by the day. */
function useMonth() {
  const now = today();
  const [from, to] = monthRange(now.slice(0, 7));
  return { now, from, to, parts: daysBetween(from, to) + 1, on: daysBetween(from, now), label: (p: number) => (p === 0 || (p + 1) % 5 === 0 ? String(p + 1) : ''), name: (p: number) => nth(Math.round(p) + 1), day: (p: number) => addDays(from, Math.round(p)), part: (day: string) => daysBetween(from, day) };
}
/** A week from today on. */
function useWeek() {
  const now = today();
  const day = (p: number) => addDays(now, Math.round(p));
  const weekday = (p: number) => fromDay(day(p)).toLocaleDateString('en-GB', { weekday: 'short' });
  return { now, parts: 7, on: 0, day, label: weekday, name: (p: number) => (Math.round(p) ? weekday(p) : 'Today'), long: (p: number) => dayLabel(day(p)) };
}
/** An amount in what someone wrote, and the rest of it. */
function withAmount(text: string) {
  const found = /£?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*$/.exec(text) ?? /£\s*(\d[\d,]*(?:\.\d{1,2})?)/.exec(text) ?? /\b(\d[\d,]*(?:\.\d{1,2})?)\b/.exec(text);
  return { amount: found ? parseAmount(found[1]) : null, title: (found ? text.replace(found[0], ' ') : text).replace(/\s+/g, ' ').trim() };
}

export function useMoneyLens(): Lens {
  const { relationshipId } = useMine();
  const { kind } = useCouple();
  const month = useMonth();
  const { now, from, to, parts } = month;
  const items = useMoney().data ?? [];
  const pots = usePots().data ?? [];
  const { current, incoming, outgoing } = useMoneyNow();
  const [item, setItem] = useState<MoneyDraft | null>(null);
  const [pot, setPot] = useState<PotDraft | null>(null);
  const all = paymentsBetween(items, from, to);
  const saving = pots.filter((p) => p.target || (p.monthly && p.balance >= 0));
  const total = (direction: 'in' | 'out') => sum(all.filter((p) => p.item.direction === direction).map((p) => p.item.amount));
  const monthly = sum(saving.map((p) => p.monthly));
  const goal = saving.find((p) => p.target);
  const thick = (n: number) => Math.min(1.6, 0.5 + n / 900);
  const free = leftOver(items, pots, now);
  const left = current === null ? null : sum([current, incoming, -outgoing]);
  return {
    ...month, title: `Money in ${monthLabel(now.slice(0, 7)).split(' ')[0]}`, aim: 'money',
    rings: [{ id: 'save', label: 'Savings', tone: 'gold' }, { id: 'out', label: 'Out', tone: 'me' }, { id: 'in', label: 'In', tone: 'partner' }],
    things: (front) => {
      const alone = front.length === 1 && front[0] === 'save';
      return [
        ...(alone ? [] : all.map(({ item: i, day }): Thing => ({
          id: i.id + day, ring: i.direction, part: month.part(day), title: i.title, icon: iconOf(i.title, i.direction === 'in' ? 'arrow-down-left' : 'credit-card'), thick: thick(i.amount), when: month.name(month.part(day)),
          sub: `${pounds(i.amount)} ${i.direction}${i.by_hand ? ', to pay yourself' : ''}`, press: () => (i.split ? router.push('/money') : setItem(i)),
          ...(i.by_hand && i.direction === 'out' && !(i.paid_until && i.paid_until >= day) && { checkName: `Paid ${i.title}`, check: () => void mark(() => savePaid(i.id, { paid_until: day, paid_on: now }), () => {}) }),
          ...(i.repeats === 'once' && !i.split && { move: (p: number) => saveMoneyItem(relationshipId, { ...i, starts_on: month.day(p) }) }),
        }))),
        ...saving.map((p, i): Thing => ({
          id: p.id, ring: 'save', part: spread(i, saving.length, parts), title: p.title, icon: p.target ? 'target' : 'archive', thick: thick(p.monthly), ...(alone && p === goal && { share: Math.min(1, p.balance / p.target!), part: 0 }),
          sub: alone && p.target ? targetText(p, free, now) : `${pounds(p.balance)}${p.target ? ` of ${short(p.target)}` : ''}${p.monthly ? `, ${short(p.monthly)} a month` : ''}`, press: () => setPot(p),
        })).filter((t) => !alone || t.share === undefined || t.id === goal?.id),
      ];
    },
    middle: (front, part, here) => {
      if (front.length === 1 && front[0] === 'save') return goal ? [{ text: goal.title, size: 17 }, { text: short(goal.balance), size: 31, tone: 'ink', heading: true }, { text: `of ${short(goal.target!)}`, size: 16 }] : [{ text: short(monthly), size: 31, tone: 'ink', heading: true }, { text: 'put away a month', size: 15 }];
      if (part !== month.on) {
        const amount = sum(here.map((h) => all.find((p) => p.item.id + p.day === h.id)?.item.amount ?? 0));
        return [{ text: month.name(part), size: 17 }, ...(here.length ? [{ text: amount ? short(amount) : here[0].title, size: 27, tone: 'ink' as const, heading: true }, { text: here.length > 1 ? `${here.length} things` : here[0].title, size: 16 }] : [{ text: 'Nothing', size: 20 }])];
      }
      if (front.length === 1) return [{ text: front[0] === 'in' ? 'coming in' : 'going out', size: 16 }, { text: short(total(front[0] as 'in' | 'out')), size: 31, tone: 'ink', heading: true }, { text: 'this month', size: 15 }];
      if (left === null) return [{ text: short(total('in')), size: 25, tone: 'partner', heading: true }, { text: 'in this month', size: 14 }, { text: 'Tap: what’s in the account?', size: 13.5, tone: 'gold' }];
      return [{ text: short(left), size: 31, tone: 'ink', heading: true }, { text: left < 0 ? 'short this month' : 'free to spend', size: 16, tone: 'gold' }, ...(left > 0 ? [{ text: `${short(left / (parts - month.on))} a day`, size: 14 }] : [])];
    },
    figures: [{ label: 'In', value: short(total('in')), ring: 'in' }, { label: 'Out', value: short(total('out')), ring: 'out' }, { label: 'Savings', value: short(monthly), ring: 'save' }],
    empty: 'Nothing here yet. Tap a ring on a day to add it, like “rent 600”.',
    add: {
      hint: () => 'What, and how much? Shoes 40',
      missing: (text) => (withAmount(text).amount ? null : 'How much is it? Put it behind it, like “Shoes 40”.'),
      start: (ring) => { if (ring !== 'save') return false; setPot(newPot('savings')); return true; },
      save: async (text, part, ring) => {
        const { amount, title } = withAmount(text);
        const u = { ...understand(title, { today: now, now: 0, aim: { kind: 'money' }, chosen: 'money' }), title: title || 'Something', amount: amount!, direction: ring as 'in' | 'out', day: month.day(part), minute: null, repeats: 'once' as const };
        return (await put(u, { me: '', shared: relationshipId, mine: relationshipId, who: null, child: null, couple: kind === 'couple' })).undo;
      },
    },
    sheet: item ? <MoneySheet initial={item} onClose={() => setItem(null)} /> : pot ? <PotSheet target={Boolean(pot.target)} initial={pot} onClose={() => setPot(null)} /> : null,
  };
}

export function useKitchenLens(): Lens {
  const { relationshipId, me, couple } = useCouple();
  const week = useWeek();
  const { now } = week;
  const meals = (useMeals().data ?? []).filter((m) => m.day >= now && m.day <= week.day(6));
  const lists = useLists().data ?? [];
  const buy = lists.flatMap((l) => l.shopping_items).filter((i) => !i.purchased_at);
  const nearly = (useFridge().data ?? []).filter((i) => i.staple && low(i));
  const [meal, setMeal] = useState<Meal | ReturnType<typeof newMeal> | null>(null);
  const [food, setFood] = useState<FridgeItem | null>(null);
  const on = (p: number) => meals.filter((m) => m.day === week.day(p));
  const main = (p: number) => on(p).find((m) => m.meal === 'dinner') ?? on(p)[0];
  return {
    ...week, title: 'Kitchen this week', aim: 'buy',
    rings: [{ id: 'low', label: 'Running low', tone: 'kids' }, { id: 'buy', label: 'To buy', tone: 'gold' }, { id: 'meal', label: 'Meals', tone: 'me' }],
    things: () => [
      ...meals.map((m): Thing => ({ id: m.id, ring: 'meal', part: daysBetween(now, m.day) + (m.meal === 'breakfast' ? -0.3 : m.meal === 'lunch' ? -0.12 : m.meal === 'snack' ? 0.34 : 0.12), title: m.title, icon: 'coffee', sub: mealName(m.meal).toLowerCase(), when: week.name(daysBetween(now, m.day)), press: () => setMeal(m), move: (p) => saveMeal(relationshipId, { ...m, day: week.day(p) }) })),
      // They are for no day in particular, so they are simply next to each other.
      ...buy.map((i, n): Thing => ({ id: i.id, ring: 'buy', part: spread(n, buy.length, 7), title: i.name, icon: 'shopping-cart', sub: i.quantity || 'on the list', press: () => got(i.id), check: () => got(i.id), checkName: `Got ${i.name}` })),
      ...nearly.map((i, n): Thing => ({ id: i.id, ring: 'low', part: spread(n, nearly.length, 7), title: i.name, icon: 'battery', sub: muchOf(i), press: () => setFood(i) })),
    ],
    middle: (front, part) => {
      if (front.length === 1 && front[0] !== 'meal') { const list = front[0] === 'buy' ? buy.map((b) => b.name) : nearly.map((b) => b.name); return [{ text: String(list.length), size: 33, tone: 'ink', heading: true }, { text: front[0] === 'buy' ? 'to buy' : 'running low', size: 16 }]; }
      const m = main(part);
      return [{ text: week.long(part), size: 16 }, { text: m?.title ?? 'Nothing yet', size: front.length > 1 ? 20 : 26, tone: 'ink', heading: true }, ...(part === 0 && buy.length && front.includes('buy') ? [{ text: `${buy.length} to buy`, size: 15, tone: 'gold' as const }] : [])];
    },
    figures: [{ label: 'Meals', value: String(meals.length), ring: 'meal' }, { label: 'To buy', value: String(buy.length), ring: 'buy' }, { label: 'Running low', value: String(nearly.length), ring: 'low' }],
    empty: 'Nothing planned yet. Tap the Meals ring on a day, and write what it is.',
    add: {
      hint: (ring) => (ring === 'meal' ? 'What’s for dinner?' : 'What do you need?'),
      save: async (text, part, ring) => {
        if (ring === 'meal') { await saveMeal(relationshipId, { ...newMeal(week.day(part)), title: text.trim() }); return null; }
        const u = understand(text, { today: now, now: 0, aim: { kind: 'buy' }, chosen: 'buy' });
        return (await put(u, { me: me.id, shared: relationshipId, mine: relationshipId, who: null, child: null, list: lists[0], couple })).undo;
      },
    },
    sheet: meal ? <MealSheet start={meal} onClose={() => setMeal(null)} /> : food ? <FoodSheet start={food} onClose={() => setFood(null)} /> : null,
  };
}
const got = (id: string) => void mark(() => setPurchased(id, true), () => showPurchased(id, true));

export function useNotesLens(): Lens {
  const { me, partner, partnerName, relationshipId } = useCouple();
  const notes = useQuickNotes().data ?? [];
  const [note, setNote] = useState<(NoteValues & { mine: boolean }) | null>(null);
  const [own, ours] = [notes.filter((n) => !n.relationship_id), notes.filter((n) => n.relationship_id)];
  const things = (ring: string, list: typeof notes) => list.map((n, i): Thing => {
    const title = n.body.trim().split('\n')[0] || 'Voice note';
    return { id: n.id, ring, part: spread(i, list.length, 12), title, icon: n.voice_path ? 'mic' : iconOf(title, 'edit-3'), thick: 0.6, sub: ring === 'own' ? 'only you see this' : `you and ${partnerName}`, press: () => setNote({ id: n.id, body: n.body, shared: ring === 'ours', voice: n.voice_path, mine: n.created_by === me.id }) };
  });
  return {
    title: 'Notes', parts: 12, on: 0, loose: true, label: () => '', name: () => '', aim: 'note',
    rings: [{ id: 'own', label: 'Only yours', tone: 'me' }, ...(partner ? [{ id: 'ours', label: 'Ours', tone: 'gold' as const }] : [])],
    things: () => [...things('own', own), ...(partner ? things('ours', ours) : [])],
    middle: (front) => { const list = notes.filter((n) => front.includes(n.relationship_id ? 'ours' : 'own')); return list.length ? [{ text: list[0].body.trim().split('\n')[0] || 'Voice note', size: 20, tone: 'ink', heading: true }, { text: list.length > 1 ? `and ${list.length - 1} more` : 'the last one', size: 15 }] : [{ text: 'Tap a ring to write', size: 17 }]; },
    press: () => router.push('/notes'),
    figures: [...(partner ? [{ label: 'Ours', value: String(ours.length), ring: 'ours' }] : []), { label: 'Only yours', value: String(own.length), ring: 'own' }],
    empty: 'No notes yet. Tap a ring to write one.',
    add: {
      hint: (ring) => (ring === 'ours' ? `${partnerName} sees it too` : 'Only you see it'),
      save: async (text, _, ring) => { await saveQuickNote({ body: text.trim(), shared: ring === 'ours', voice: null }, me.id, relationshipId); return null; },
    },
    sheet: note ? <QuickNoteSheet note={note} canHide={note.mine} onChange={(n) => setNote({ ...n, mine: note.mine })} onClose={() => setNote(null)} onSaved={() => setNote(null)} /> : null,
  };
}
