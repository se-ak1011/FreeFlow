import type { FridgeItem, FridgePlace, FridgeReading, Meal, ShoppingList } from '../../lib/types.ts';
import { addDays, toDay, today } from '../../lib/dates.ts';

export const places: { value: FridgePlace; label: string }[] = [
  { value: 'freezer', label: 'Freezer' }, { value: 'shelf', label: 'Shelves' }, { value: 'door', label: 'Door' }, { value: 'drawer', label: 'Fruit and veg' }, { value: 'cupboard', label: 'Cupboard' },
];
export const levels = [{ value: 100, label: 'Full' }, { value: 50, label: 'Half' }, { value: 20, label: 'Nearly gone' }, { value: 0, label: 'Gone' }] as const;
export const levelWords = (level: number) => (level <= 0 ? 'gone' : level <= 25 ? 'nearly gone' : level < 45 ? 'less than half' : level <= 60 ? 'half' : level < 90 ? 'more than half' : 'full');

const same = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/** What is gone or nearly gone, the emptiest first, and whether it is on a shopping list already. */
export function missing(items: FridgeItem[], lists: ShoppingList[]) {
  const open = new Set(lists.flatMap((l) => l.shopping_items.filter((i) => !i.purchased_at).map((i) => same(i.name))));
  return items.filter((i) => i.level <= 25).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)).map((item) => ({ item, listed: open.has(same(item.name)) }));
}

/** How Flow gets to know what was there, with a name for each. */
export const known = (items: FridgeItem[]) => items.slice(0, 120).map((i, n) => ({ ref: `F${n + 1}`, name: i.name, place: i.place, level: i.level }));

/** What the household is used to eating and what is planned, with what it takes. */
export function usualMeals(meals: Meal[], now = today()): string[] {
  const seen = new Set<string>();
  const line = (m: Meal, when: string) => (m.ingredients.length && !seen.has(same(m.title)) && seen.add(same(m.title)) ? [`${m.title} (${when}): ${m.ingredients.join('; ')}`.slice(0, 500)] : []);
  const planned = meals.filter((m) => m.day >= now && m.day <= addDays(now, 7)).flatMap((m) => line(m, `planned for ${m.day}`));
  const before = [...meals].reverse().filter((m) => m.day < now && m.day >= addDays(now, -28)).flatMap((m) => line(m, 'had lately'));
  return [...planned, ...before].slice(0, 30);
}

export type FridgeDraft = Pick<FridgeItem, 'name' | 'picture' | 'place' | 'level'> & { id?: string };
export interface Changes { added: FridgeDraft[]; changed: { id: string; level: number }[]; /** Nobody has missed these for weeks. */ dropped: string[] }

const forgotten = 21;
/** What a photo changes. What wasn't in it stays as it was. */
export function changesFrom(reading: FridgeReading, items: FridgeItem[], now = today()): Changes {
  const refs = new Map(known(items).map((k, n) => [k.ref, items[n]]));
  const byName = new Map(items.map((i) => [same(i.name), i]));
  const changed = new Map<string, number>();
  const added = new Map<string, FridgeDraft>();
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
  for (const s of reading.seen) {
    const name = s.name.trim().slice(0, 60);
    const old = (s.ref ? refs.get(s.ref) : undefined) ?? byName.get(same(name));
    // Something that is in the photo isn't gone, however little there is.
    const level = Math.max(5, clamp(s.level));
    if (old) changed.set(old.id, level);
    else if (name) added.set(same(name), { name, picture: s.picture, place: s.place, level });
  }
  for (const ref of reading.gone) { const old = refs.get(ref); if (old && !changed.has(old.id)) changed.set(old.id, 0); }
  // What the meals need and isn't there gets an outline.
  for (const m of reading.missing) {
    const name = m.name.trim().slice(0, 60);
    if (name && !byName.has(same(name)) && !added.has(same(name))) added.set(same(name), { name, picture: m.picture, place: m.place, level: 0 });
  }
  const dropped = items.filter((i) => i.level === 0 && !changed.has(i.id) && toDay(new Date(i.changed_at)) < addDays(now, -forgotten)).map((i) => i.id);
  return { added: [...added.values()], changed: [...changed].filter(([id, level]) => items.find((i) => i.id === id)!.level !== level).map(([id, level]) => ({ id, level })), dropped };
}

/** What a photo came to, in one line. */
export function inWords(reading: FridgeReading, { added, changed }: Changes): string {
  const seen = reading.seen.length;
  const gone = changed.filter((c) => c.level === 0).length;
  const need = added.filter((a) => a.level === 0).length;
  return [`Flow saw ${seen} ${seen === 1 ? 'thing' : 'things'}.`, gone ? `${gone} ${gone === 1 ? 'has' : 'have'} run out.` : '', need ? `${need} ${need === 1 ? 'is' : 'are'} missing for your meals.` : ''].filter(Boolean).join(' ');
}
