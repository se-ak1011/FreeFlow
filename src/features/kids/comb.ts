/** Where the cells of a honeycomb go, as large as the room allows. */
export interface Comb { size: number; width: number; height: number; cells: { x: number; y: number }[] }

/** A cell is so much taller than wide; rows and columns are so far apart, in widths of a cell. */
export const tall = 1.15;
const across = 1.05;
const down = tall * 0.75 + 0.05;

/** Every way to put `count` cells in rows that differ by one at most, so that they always lie into each other. */
function ways(count: number, most: number): number[][] {
  const all: number[][] = [];
  const go = (left: number, rows: number[]) => {
    if (!left) { all.push(rows); return; }
    const last = rows.at(-1);
    for (let n = Math.min(most, left); n >= 1; n--) if (last === undefined || Math.abs(last - n) <= 1) go(left - n, [...rows, n]);
  };
  go(count, []);
  return all;
}
/** Where rows begin, in half cells. Each lies half a cell beside the one above it. */
function starts(rows: number[]): { at: number[]; span: number } {
  const at: number[] = [];
  rows.forEach((n, i) => { const middle = -n; at.push(i && (middle - at[i - 1]) % 2 === 0 ? middle + (i % 2 ? 1 : -1) : middle); });
  const [from, to] = [Math.min(...at), Math.max(...at.map((a, i) => a + rows[i] * 2))];
  return { at: at.map((a) => a - from), span: (to - from) / 2 };
}

/** `least`: rather scroll than smaller than this. */
export function comb(count: number, width: number, height: number, { least = 0, most = Infinity, rows: given }: { least?: number; most?: number; /** How many go in each row, for more than there are ways to try. */ rows?: number[] } = {}): Comb {
  if (!count) return { size: 0, width: 0, height: 0, cells: [] };
  let best: { size: number; rows: number[]; at: number[]; span: number; cost: number } | null = null;
  for (const rows of given ? [given] : ways(count, 6)) {
    const { at, span } = starts(rows);
    const wide = width / ((span - 1) * across + 1);
    const size = Math.min(most, wide, Math.max(height / (tall + (rows.length - 1) * down), least));
    // Of two that are as large, the one that fits without scrolling wins, then the one that is more even.
    const cost = (Math.max(0, (tall + (rows.length - 1) * down) * size - height) / size) * 5 + rows.reduce((n, r) => n + Math.abs(r - count / rows.length), 0) + rows.length * 0.1 + (rows.every((r, i) => r === rows[rows.length - 1 - i]) ? 0 : 0.5);
    if (!best || size > best.size + 0.5 || (size > best.size - 0.5 && cost < best.cost)) best = { size, rows, at, span, cost };
  }
  const { size, rows, at, span } = best!;
  return {
    size, width: ((span - 1) * across + 1) * size, height: (tall + (rows.length - 1) * down) * size,
    cells: rows.flatMap((n, row) => Array.from({ length: n }, (_, i) => ({ x: (at[row] / 2 + i) * across * size, y: row * down * size }))),
  };
}
/** Rows for a long list: as many across as there is room for, and one less in every other. */
export function longRows(count: number, across: number): number[] {
  const rows: number[] = [];
  for (let left = count; left > 0;) { const n = Math.min(left, rows.length % 2 ? across - 1 : across); rows.push(n); left -= n; }
  return rows;
}
