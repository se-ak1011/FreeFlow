import type { Placed } from '../lib/types.ts';

/** Moves a card one place among the ones that can be seen, skipping hidden ones such as those of a switched-off space. */
export function move(cards: Placed[], id: string, step: -1 | 1, seen: (id: string) => boolean): Placed[] {
  const from = cards.findIndex((c) => c.id === id);
  let to = from + step;
  while (to >= 0 && to < cards.length && !seen(cards[to].id)) to += step;
  if (from < 0 || to < 0 || to >= cards.length) return cards;
  const next = [...cards];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export type Row<C> = { wide: C } | { left: C[]; right: C[] };

/** Full-width cards get a row of their own; the narrow ones in between are dealt over two columns. */
export function rows<C>(cards: C[], isWide: (card: C) => boolean): Row<C>[] {
  const result: Row<C>[] = [];
  for (const card of cards) {
    const last = result.at(-1);
    if (isWide(card)) result.push({ wide: card });
    else if (last && 'left' in last) (last.left.length > last.right.length ? last.right : last.left).push(card);
    else result.push({ left: [card], right: [] });
  }
  return result;
}

export type Arrangement = 'single' | 'pairs' | 'focus' | 'open';
const inFocus = 3;

/** Arranges a whole page in one go, keeping the order, colours and charts. Focus folds everything after the first few cards. */
export function arrangeAll(cards: Placed[], template: Arrangement, seen: (id: string) => boolean): Placed[] {
  const first = cards.filter((c) => seen(c.id)).slice(0, inFocus);
  return cards.map((c) => {
    if (template === 'single') return { ...c, wide: true };
    if (template === 'pairs') return { ...c, wide: false };
    return { ...c, folded: template === 'focus' && !first.includes(c) };
  });
}
