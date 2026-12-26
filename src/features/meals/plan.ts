import type { Meal, MealKind, ShoppingList } from '../../lib/types.ts';

/** In the order of the day. */
export const mealKinds: { value: MealKind; label: string }[] = [{ value: 'breakfast', label: 'Breakfast' }, { value: 'lunch', label: 'Lunch' }, { value: 'dinner', label: 'Dinner' }, { value: 'snack', label: 'Snack' }];
export const mealName = (kind: MealKind) => mealKinds.find((k) => k.value === kind)!.label;
const order = (m: Meal) => mealKinds.findIndex((k) => k.value === m.meal);
export const mealsOn = (meals: Meal[], day: string) => meals.filter((m) => m.day === day).sort((a, b) => order(a) - order(b));

const same = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();
/** What someone typed, one thing on each line or with commas in between. A comma inside a number stays. */
export const ingredientsFrom = (text: string) => {
  const seen = new Set<string>();
  return text.split(/\n|,(?!\d)/).map((l) => l.replace(/^[\s\-•*]+/, '').replace(/\s+/g, ' ').trim().slice(0, 100)).filter((l) => l && !seen.has(same(l)) && seen.add(same(l))).slice(0, 40);
};

export interface Needed { name: string; /** The meals it is for. */ for: string[]; /** It is on a list already. */ listed: boolean }
/** Everything the meals of these days take that wasn't put on a list yet, each thing once. */
export function needed(meals: Meal[], lists: ShoppingList[], from: string, to: string): { items: Needed[]; meals: Meal[] } {
  const open = new Set(lists.flatMap((l) => l.shopping_items.filter((i) => !i.purchased_at).map((i) => same(i.name))));
  const planned = meals.filter((m) => m.day >= from && m.day <= to && !m.shopped && m.ingredients.length).sort((a, b) => a.day.localeCompare(b.day) || order(a) - order(b));
  const items = new Map<string, Needed>();
  for (const m of planned) for (const name of m.ingredients) {
    const item = items.get(same(name)) ?? { name, for: [], listed: open.has(same(name)) };
    item.for.push(m.title);
    items.set(same(name), item);
  }
  return { items: [...items.values()], meals: planned };
}

/** Meals you had or planned before, the most frequent first, as they were the last time. */
export function known(meals: Meal[], kind: MealKind, easyFirst = false): Meal[] {
  const all = new Map<string, { last: Meal; times: number }>();
  for (const m of meals) {
    if (m.meal !== kind) continue;
    const before = all.get(same(m.title));
    all.set(same(m.title), { last: before && before.last.day > m.day ? before.last : m, times: (before?.times ?? 0) + 1 });
  }
  return [...all.values()].sort((a, b) => (easyFirst ? Number(b.last.easy) - Number(a.last.easy) : 0) || b.times - a.times || b.last.day.localeCompare(a.last.day)).map((k) => k.last);
}

/** "Dinner: Pasta bake" for something in the routine that is a meal, if one is planned. */
export function withMeal(title: string, meals: Meal[], day: string): string {
  const kind = mealKinds.find((k) => k.label.toLowerCase() === title.trim().toLowerCase())?.value;
  const planned = kind ? meals.filter((m) => m.day === day && m.meal === kind).map((m) => m.title) : [];
  return planned.length ? `${title.trim()}: ${planned.join(' and ')}` : title;
}
