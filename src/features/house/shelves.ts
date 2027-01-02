/** What stands on which shelf: every kind begins on a shelf of its own, and they move closer together when there is a lot. */
export interface Shelf<T> { label: string; items: T[] }
export function shelve<T>(groups: { label: string; items: T[] }[], rows: number, { least = 5, most = 9 } = {}): { shelves: Shelf<T>[]; each: number } {
  const all = groups.filter((g) => g.items.length);
  let each = least;
  const need = () => all.reduce((n, g) => n + Math.ceil(g.items.length / each), 0);
  while (need() > rows && each < most) each++;
  const shelves = all.flatMap((g) => Array.from({ length: Math.ceil(g.items.length / each) }, (_, i) => ({ label: g.label, items: g.items.slice(i * each, (i + 1) * each) })));
  // Too much even then: the last one holds the rest, and can be moved sideways.
  if (shelves.length > rows) { const rest = shelves.splice(rows - 1); shelves.push({ label: rest[0].label, items: rest.flatMap((s) => s.items) }); }
  return { shelves, each };
}
