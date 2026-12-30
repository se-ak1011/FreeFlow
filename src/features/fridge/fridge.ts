import type { FridgeItem, FridgePlace, ShoppingList } from '../../lib/types.ts';
import { left, low } from './kitchen.ts';

export const places: { value: FridgePlace; label: string }[] = [
  { value: 'freezer', label: 'Freezer' }, { value: 'shelf', label: 'Shelves' }, { value: 'door', label: 'Door' }, { value: 'drawer', label: 'Fruit and veg' }, { value: 'cupboard', label: 'Cupboard' },
];
export const levels = [{ value: 100, label: 'Full' }, { value: 50, label: 'Half' }, { value: 20, label: 'Nearly gone' }, { value: 0, label: 'Gone' }] as const;
export const levelWords = (level: number) => (level <= 0 ? 'gone' : level <= 25 ? 'nearly gone' : level < 45 ? 'less than half' : level <= 60 ? 'half' : level < 90 ? 'more than half' : 'full');

/** How much there is, in words. */
export const muchOf = (item: Pick<FridgeItem, 'level' | 'pack'>) => { const many = left(item); return many ? `${many} left` : levelWords(item.level); };

const same = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/** What is gone or nearly gone, the emptiest first, and whether it is on a shopping list already. */
export function missing(items: FridgeItem[], lists: ShoppingList[]) {
  const open = new Set(lists.flatMap((l) => l.shopping_items.filter((i) => !i.purchased_at).map((i) => same(i.name))));
  return items.filter(low).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)).map((item) => ({ item, listed: open.has(same(item.name)) }));
}

export type FridgeDraft = Pick<FridgeItem, 'name' | 'picture' | 'place' | 'level'> & Partial<Pick<FridgeItem, 'pack' | 'staple'>> & { id?: string };
