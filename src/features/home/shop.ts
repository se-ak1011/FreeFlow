import type { ShoppingItem } from '../../lib/types.ts';

/** What was bought this long ago still belongs to the same trip to the shops. */
const trip = 18 * 3_600_000;

/** How far someone is with the shopping. What is left from an earlier trip doesn't count. Null before anything is bought. */
export function shopFar(items: Pick<ShoppingItem, 'purchased_at'>[], now = Date.now()): { done: number; total: number } | null {
  const done = items.filter((i) => i.purchased_at && now - Date.parse(i.purchased_at) < trip).length;
  return done ? { done, total: done + items.filter((i) => !i.purchased_at).length } : null;
}
/** Half of two is 50. Never 100 before it is really done, nor 0 once something is. */
export const percent = (done: number, total: number) => (done >= total ? 100 : done <= 0 ? 0 : Math.min(99, Math.max(1, Math.round((done / total) * 100))));

/** Why something is on the list by itself. */
export const whyOf = (why?: string | null) => (why ? `For ${why}` : why === '' ? 'Running low' : '');
