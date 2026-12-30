export interface Place { x: number; y: number; width: number; height: number }
const [largest, least] = [80, 56];
const cap = 28;
const tallOf = (one: number) => one * 1.15;

/** Where the cells are for this width, and how large the clock in their middle is. */
function lay(count: number, width: number, size: number, one: number) {
  const tall = tallOf(one);
  const r = size / 2 + tall / 2 + 2;
  // Not beside the clock, where it is widest, but in the corners it leaves.
  const most = (Math.asin(Math.min(0.9, (width - one) / 2 / r)) * 180) / Math.PI;
  const rows = [Math.floor(count / 2), Math.ceil(count / 2)];
  const steps = rows.map((n) => (n > 1 ? Math.min(cap, (2 * most) / (n - 1)) : 0));
  const places = rows.flatMap((n, row) => Array.from({ length: n }, (_, i) => {
    const at = ((i - (n - 1) / 2) * steps[row] * Math.PI) / 180;
    return { x: r * Math.sin(at), y: (row ? 1 : -1) * r * Math.cos(at) };
  }));
  const top = Math.max(size / 2, ...places.map((p) => -p.y + tall / 2));
  const low = Math.max(size / 2, ...places.map((p) => p.y + tall / 2));
  const close = rows.some((n, i) => n > 1 && 2 * r * Math.sin((steps[i] * Math.PI) / 360) < one * 1.1);
  return { places, top, height: top + low, close, tall };
}

/** A clock with cells around it, above and below, that fits in the room there is. The clock stays as large as it can: smaller cells come first. */
export function orbit(count: number, width: number, room: number): { size: number; clock: { x: number; y: number }; cells: Place[]; height: number } {
  const full = Math.min(width, 440);
  let one = largest;
  while (one > least && lay(count, width, full, one).close) one -= 1;
  while (one > least && lay(count, width, full, one).height > room) one -= 1;
  let size = full;
  while (size > 250 && lay(count, width, size, one).height > room) size -= 2;
  // A smaller clock brings its cells closer together.
  while (one > least && lay(count, width, size, one).close) one -= 1;
  const { places, top, height, tall } = lay(count, width, size, one);
  return {
    size, height, clock: { x: (width - size) / 2, y: top - size / 2 },
    cells: places.map((p) => ({ x: width / 2 + p.x - one / 2, y: top + p.y - tall / 2, width: one, height: tall })),
  };
}

/** How many cells there are in each row, so that every row falls between the cells of the one above. */
const rowsFor: Record<number, number[]> = { 5: [3, 2], 6: [3, 3], 7: [4, 3], 8: [3, 2, 3], 9: [3, 3, 3], 10: [3, 4, 3], 11: [4, 3, 4], 12: [4, 4, 4] };
/** Cells like a honeycomb, and a clock above it with what is left. The cells give way first, then the clock, and then the cells again. */
export function comb(count: number, width: number, room: number): { size: number; cells: Place[]; height: number } {
  const rows = count <= 4 ? [count] : rowsFor[count] ?? Array.from({ length: Math.ceil(count / 4) }, (_, i) => Math.min(4, count - i * 4));
  const gap = 5;
  // Rows that are as long as the one above move half a cell to a side.
  const shifts = rows.some((n, i) => i > 0 && n === rows[i - 1]);
  const across = Math.max(...rows) + (shifts ? 0.5 : 0);
  const at = (one: number) => ({ tall: tallOf(one), step: tallOf(one) * 0.75 + gap * 0.87 });
  const high = (one: number) => at(one).tall + (rows.length - 1) * at(one).step;
  // The + and the notes are in the corners beside the last row.
  const last = rows[rows.length - 1];
  let one = Math.min(106, (width + gap) / across - gap, last <= 3 ? (width - 2 * 54 + gap) / last - gap : Infinity);
  const under = 10;
  while (one > 78 && room - high(one) - under < Math.min(width, 320)) one -= 1;
  while (one > 64 && room - high(one) - under < 262) one -= 1;
  const size = Math.max(230, Math.min(width, 400, room - high(one) - under));
  const { tall, step } = at(one);
  const cells = rows.flatMap((n, row) => {
    const wide = n * one + (n - 1) * gap;
    const left = (width - wide) / 2 + (shifts ? ((row % 2 ? 1 : -1) * (one + gap)) / 4 : 0);
    return Array.from({ length: n }, (_, i) => ({ x: left + i * (one + gap), y: size + under + row * step, width: one, height: tall }));
  });
  return { size, cells, height: size + under + high(one) };
}

/** Only cells, in rows of at most five that lie in each other. */
export function rows(count: number, width: number): { cells: Place[]; height: number } {
  if (!count || !width) return { cells: [], height: 0 };
  const gap = 5;
  const most = count <= 5 ? count : count === 6 ? 3 : count <= 7 ? 4 : 5;
  // Every other row is one shorter, so that it falls between the cells above it.
  const each: number[] = [];
  for (let left = count; left > 0;) { const n = Math.min(left, each.length % 2 ? most - 1 : most); each.push(n); left -= n; }
  const one = Math.min(96, (width + gap) / most - gap);
  const step = tallOf(one) * 0.75 + gap * 0.87;
  // Every other row begins half a cell in. A short last one keeps to that, in the middle.
  const cells = each.flatMap((n, row) => {
    const first = row % 2 ? 0.5 + Math.floor((most - 1 - n) / 2) : Math.floor((most - n) / 2);
    const left = (width - most * one - (most - 1) * gap) / 2 + first * (one + gap);
    return Array.from({ length: n }, (_, i) => ({ x: left + i * (one + gap), y: row * step, width: one, height: tallOf(one) }));
  });
  return { cells, height: tallOf(one) + (each.length - 1) * step };
}

/** A cell with a point at the top and round corners, `inside` its edge by so much. */
export function hexagon(width: number, height: number, inside = 0, round = 0.17): string {
  const [w, h] = [width / 2 - inside, height / 2 - inside];
  const corners = [[0, -h], [w, -h / 2], [w, h / 2], [0, h], [-w, h / 2], [-w, -h / 2]].map(([x, y]) => [x + width / 2, y + height / 2]);
  const between = ([a, b]: number[], [c, d]: number[], share: number) => `${(a + (c - a) * share).toFixed(2)} ${(b + (d - b) * share).toFixed(2)}`;
  return `${corners.map((c, i) => `${i ? 'L' : 'M'}${between(c, corners[(i + 5) % 6], round)}Q${c[0].toFixed(2)} ${c[1].toFixed(2)} ${between(c, corners[(i + 1) % 6], round)}`).join('')}Z`;
}

/** How far the point of a cell as large as a page stands out: enough to be a cell, with most of its height left for what is in it. */
export const pointOf = (width: number, height: number) => Math.round(Math.min(width * 0.24, Math.max(64, height * 0.13)));
/** A cell stretched to hold a whole page: a point at the top and one at the bottom, or a flat end where a point would take room. */
export function longCell(width: number, height: number, top: number, bottom: number, inside = 0, round = 26): string {
  const [l, r, t, b, m] = [inside, width - inside, inside, height - inside, width / 2];
  const corners = [[m, t], [r, t + top], [r, b - bottom], ...(bottom ? [[m, b]] : []), [l, b - bottom], [l, t + top]];
  const toward = ([a, c]: number[], [d, e]: number[]) => { const k = Math.min(0.5, round / Math.max(1, Math.hypot(d - a, e - c))); return `${(a + (d - a) * k).toFixed(1)} ${(c + (e - c) * k).toFixed(1)}`; };
  return `${corners.map((c, i) => `${i ? 'L' : 'M'}${toward(c, corners[(i + corners.length - 1) % corners.length])}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${toward(c, corners[(i + 1) % corners.length])}`).join('')}Z`;
}
