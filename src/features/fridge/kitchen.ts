import type { FridgeItem, FridgePlace, Meal } from '../../lib/types.ts';
import { addDays, toDay } from '../../lib/dates.ts';
import { pictureFor, type Picture } from './foods.ts';

/** `pack`: how many there are when it is full, or how many times one lasts. `count`: they are counted one by one, such as eggs. */
export interface Staple { name: string; picture: Picture; place: FridgePlace; pack: number | null; count?: boolean }
const food = (name: string, picture: Picture, place: FridgePlace, pack: number | null = null, count = false): Staple => ({ name, picture, place, pack, count });

/** What someone is asked, a few at a time. */
export const questions: { title: string; foods: Staple[] }[] = [
  { title: 'In the fridge', foods: [food('Milk', 'milk', 'door', 6), food('Cheese', 'cheese', 'shelf', 6), food('Eggs', 'eggs', 'door', 6, true), food('Yoghurt', 'yoghurt', 'shelf', 4, true), food('Butter', 'butter', 'door', 10), food('Ham', 'ham', 'shelf', 4)] },
  { title: 'Bread and wraps', foods: [food('Sandwich bread', 'bread', 'cupboard', 10), food('Baguette', 'baguette', 'cupboard', 1, true), food('Burger buns', 'buns', 'cupboard', 4, true), food('Tortillas', 'wraps', 'cupboard', 8, true), food('Tacos', 'tacos', 'cupboard', 10, true), food('Naan', 'naan', 'cupboard', 2, true)] },
  { title: 'Rice and pasta', foods: [food('White rice', 'rice', 'cupboard', 6), food('Brown rice', 'rice', 'cupboard', 6), food('Spaghetti', 'pasta', 'cupboard', 5), food('Penne', 'pasta', 'cupboard', 5), food('Macaroni', 'pasta', 'cupboard', 5), food('Noodles', 'pasta', 'cupboard', 4)] },
  { title: 'Sauces', foods: [food('Tomato sauce', 'jar', 'cupboard', 2), food('Pesto', 'jar', 'cupboard', 3), food('Curry sauce', 'jar', 'cupboard', 1), food('Ketchup', 'sauce', 'cupboard'), food('Mayonnaise', 'sauce', 'door'), food('Soy sauce', 'bottle', 'cupboard')] },
  { title: 'Seasoning', foods: [food('Salt', 'saltpot', 'cupboard'), food('Pepper', 'pepperpot', 'cupboard'), food('Garlic powder', 'spice', 'cupboard'), food('Paprika', 'spice', 'cupboard'), food('Mixed herbs', 'spice', 'cupboard'), food('Stock cubes', 'box', 'cupboard', 8, true)] },
  { title: 'Anything else?', foods: [food('Potatoes', 'potatoes', 'drawer', 4), food('Onions', 'onions', 'drawer', 4, true), food('Carrots', 'carrots', 'drawer', 5), food('Tomatoes', 'tomatoes', 'drawer', 6, true), food('Bananas', 'bananas', 'drawer', 5, true), food('Apples', 'apples', 'drawer', 6, true),
    food('Chicken', 'chicken', 'freezer', 2), food('Mince', 'meat', 'freezer', 2), food('Frozen veg', 'peas', 'freezer', 5), food('Chips', 'chips', 'freezer', 4), food('Baked beans', 'tin', 'cupboard', 4, true), food('Cereal', 'cereal', 'cupboard', 8)] },
];

const drawer: Picture[] = ['bananas', 'apples', 'oranges', 'lemons', 'grapes', 'berries', 'tomatoes', 'cucumber', 'carrots', 'peppers', 'lettuce', 'broccoli', 'onions', 'garlic', 'potatoes', 'mushrooms', 'avocados', 'herbs'];
const placed: [FridgePlace, Picture[]][] = [
  ['door', ['milk', 'juice', 'water', 'can', 'wine', 'sauce', 'jar', 'bottle', 'eggs', 'butter']], ['drawer', drawer], ['freezer', ['icecream', 'peas', 'chips', 'pizza']],
  ['cupboard', ['pasta', 'rice', 'cereal', 'tin', 'bread', 'baguette', 'buns', 'wraps', 'naan', 'tacos', 'spice', 'saltpot', 'pepperpot']],
];
export const usualPlace = (picture: string): FridgePlace => placed.find(([, all]) => (all as string[]).includes(picture))?.[0] ?? 'shelf';
const packs: Partial<Record<Picture, number>> = { milk: 6, cheese: 6, eggs: 6, yoghurt: 4, butter: 10, ham: 4, bread: 10, baguette: 1, buns: 4, wraps: 8, naan: 2, tacos: 10, rice: 6, pasta: 5, cereal: 8, potatoes: 4, carrots: 5, onions: 4, tomatoes: 6, bananas: 5, apples: 6, oranges: 6, chicken: 2, meat: 2, fish: 2, sausages: 6, peas: 5, chips: 4, tin: 4, juice: 5 };
export const usualPack = (picture: string) => packs[picture as Picture] ?? null;
/** Something that isn't in the questions, from its name. */
export function fromName(name: string): Staple { const picture = pictureFor(name); return food(name, picture, usualPlace(picture), usualPack(picture)); }

const asked = questions.flatMap((q) => q.foods);
/** Always in the same order, with what is alike next to each other. */
export function inLine(items: FridgeItem[]): FridgeItem[] {
  const rank = (i: FridgeItem) => { const exact = asked.findIndex((f) => f.name === i.name); if (exact >= 0) return exact; const near = asked.findLastIndex((f) => f.picture === i.picture); return near >= 0 ? near + 0.5 : asked.length; };
  return [...items].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

type Stock = Pick<FridgeItem, 'level' | 'pack'>;
/** How many there are, for what is counted. */
export const left = ({ level, pack }: Stock) => (pack ? Math.round((level * pack) / 100) : null);
export const levelOf = (many: number, pack: number) => Math.round((Math.max(0, Math.min(many, pack)) * 100) / pack);
/** Time to buy it. The same as runs_low in the database. */
export function low(item: Stock) {
  const many = left(item);
  return many === null ? item.level <= 25 : many <= Math.max(item.pack! >= 3 ? 1 : 0, Math.round(item.pack! * 0.2));
}
/** One less, or one step down for what isn't counted. */
export function oneLess(item: Stock): number {
  const many = left(item);
  return many !== null ? levelOf(many - 1, item.pack!) : item.level > 60 ? 50 : item.level > 25 ? 20 : 0;
}

const filler = new Set('g kg ml l cl oz lb tbsp tsp tablespoon teaspoon cup pinch clove handful bunch slice pack packet tin can jar bag bottle of a an some few large small medium big fresh dried frozen grated chopped sliced diced tinned canned cooked ripe breast thigh fillet leg'.split(' '));
const stem = (word: string) => word.replace(/ies$/, 'y').replace(/(ato|oe)es$/, '$1').replace(/(?<=ch|sh|x)es$/, '').replace(/(?<!s)s$/, '');
const wordsOf = (text: string) => {
  const all = text.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/yogh?urts?/g, 'yoghurt').match(/[a-zà-ÿ]+/g)?.map(stem) ?? [];
  const kept = all.filter((w) => !filler.has(w));
  return kept.length ? kept : all;
};
const basics = new Set(['salt', 'pepper', 'water', 'oil', 'olive oil', 'salt pepper', 'salt and pepper', 'vegetable oil', 'sunflower oil', 'ice']);
// Whatever kind of these there is will do, if the meal just says pasta or spaghetti.
const alike: Picture[] = ['pasta', 'rice', 'cheese', 'milk'];

/** What someone has that an ingredient is about: "2 large eggs" is Eggs, and "tomato sauce" isn't Tomatoes. */
export function matchFor(ingredient: string, items: FridgeItem[]): FridgeItem | null {
  const want = wordsOf(ingredient);
  if (!want.length) return null;
  const within = (a: string[], b: string[]) => a.at(-1) === b.at(-1) && a.every((w) => b.includes(w));
  const fits = items.map((item) => {
    const have = wordsOf(item.name);
    // Red peppers aren't pepper.
    if ((item.picture === 'pepperpot') !== (pictureFor(ingredient.replace(/^[^a-z]+/i, '')) === 'pepperpot') && have.at(-1) === 'pepper') return { item, score: 0 };
    const score = have.join() === want.join() ? 3 : within(have, want) || within(want, have) ? 2 : 0;
    return { item, score };
  }).filter((f) => f.score);
  const best = fits.sort((a, b) => b.score - a.score || b.item.level - a.item.level)[0]?.item;
  if (best) return best;
  const picture = pictureFor(want.join(' '));
  return alike.includes(picture) ? items.filter((i) => i.picture === picture).sort((a, b) => b.level - a.level)[0] ?? null : null;
}

const counted = new Set(questions.flatMap((q) => q.foods).filter((f) => f.count).map((f) => f.picture));
/** How much of it a meal takes: what it says, or one for each at the table. What isn't counted lasts for so many meals. */
function usesOf(ingredient: string, item: FridgeItem, mouths: number) {
  if (!counted.has(item.picture as Picture)) return 1;
  const [, number, unit] = /^\s*(\d+)(?:\s*(?:x\b)?\s*([a-z]+))?/i.exec(ingredient) ?? [];
  if (number && !/^(g|kg|ml|l|cl|oz|lb|tbsp|tsp)$/i.test(unit ?? '')) return Math.min(50, Math.max(1, Number(number)));
  return ['tin', 'baguette', 'box', 'onions'].includes(item.picture) ? 1 : mouths;
}

export interface Take { item: string; uses: number }
export function takes(meal: Pick<Meal, 'ingredients'>, items: FridgeItem[], mouths: number): Take[] {
  const all = new Map<string, number>();
  for (const i of meal.ingredients) { const item = matchFor(i, items); if (item?.pack) all.set(item.id, (all.get(item.id) ?? 0) + usesOf(i, item, mouths)); }
  return [...all].map(([item, uses]) => ({ item, uses }));
}

export interface Settling { eaten: { meal: string; takes: Take[] }[]; planned: { meal: string; buy: string[] }[] }
const [back, ahead] = [7, 6];
/** Someone keeps track of the kitchen here. */
export const isKept = (items: FridgeItem[]) => items.some((i) => i.staple);

/** What the meals of the last days took, and what those of this week still need. Nothing until someone has filled the kitchen. */
export function settle(items: FridgeItem[], meals: Meal[], mouths: number, now: string): Settling {
  if (!isKept(items)) return { eaten: [], planned: [] };
  const open = meals.filter((m) => !m.used && m.ingredients.length).sort((a, b) => a.day.localeCompare(b.day));
  // What someone counted after a meal is right already.
  const before = (day: string) => items.filter((i) => toDay(new Date(i.changed_at)) <= day);
  const eaten = open.filter((m) => m.day < now && m.day >= addDays(now, -back)).map((m) => ({ meal: m.id, takes: takes(m, before(m.day), mouths) }));
  const there = new Map(items.map((i) => [i.id, left(i) ?? 0]));
  const takeOff = (list: Take[]) => list.flatMap(({ item, uses }) => { const had = there.get(item)!; there.set(item, Math.max(0, had - uses)); return had < uses ? [item] : []; });
  for (const e of eaten) takeOff(e.takes);
  const planned = open.filter((m) => m.day >= now && m.day <= addDays(now, ahead)).flatMap((m) => {
    const short = takeOff(takes(m, items, mouths));
    if (m.shopped) return [];
    const buy = m.ingredients.flatMap((i) => {
      const item = matchFor(i, items);
      if (!item) return basics.has(wordsOf(i).join(' ')) && pictureFor(i) !== 'peppers' || ['saltpot', 'pepperpot'].includes(pictureFor(i)) ? [] : [i];
      return item.pack ? (short.includes(item.id) ? [item.name] : []) : item.level === 0 ? [item.name] : [];
    });
    return [{ meal: m.id, buy: [...new Set(buy)] }];
  });
  return { eaten, planned };
}
