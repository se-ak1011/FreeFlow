export interface Cell { x: number; y: number; width: number; height: number }

/** Rows of cells that lie in the hollows of each other. `loose` rows are all as long, and every other one starts half a cell further. */
export function combRows(count: number): { rows: number[]; loose: boolean } {
  for (const [first, second] of [[3, 2], [2, 3]]) {
    const rows: number[] = [];
    for (let left = count; left > 0; left -= rows.at(-1)!) rows.push(rows.length % 2 ? second : first);
    if (count > 3 && rows.reduce((n, r) => n + r, 0) === count) return { rows, loose: false };
  }
  if (count <= 3) return { rows: count ? [count] : [], loose: false };
  if (count === 4) return { rows: [2, 2], loose: true };
  return { rows: Array.from({ length: Math.ceil(count / 3) }, (_, i) => Math.min(3, count - i * 3)), loose: true };
}

/** Where every cell is, for a page of this width, and how tall they are together. */
export function comb(count: number, width: number, gap = 5): { cells: Cell[]; height: number } {
  const { rows, loose } = combRows(count);
  const most = Math.max(1, ...rows);
  const shift = loose && rows.length > 1 ? 0.5 : 0;
  const one = Math.min(150, (width - gap * (most - 1 + shift)) / (most + shift));
  const tall = one * 1.15;
  const step = tall * 0.75 + gap * 0.8;
  const all = most * one + (most - 1) * gap + shift * (one + gap);
  const left = (width - all) / 2;
  const cells = rows.flatMap((n, r) => {
    const start = left + (loose ? (r % 2 ? (one + gap) / 2 : 0) : ((most - n) * (one + gap)) / 2);
    return Array.from({ length: n }, (_, i) => ({ x: start + i * (one + gap), y: r * step, width: one, height: tall }));
  });
  return { cells, height: rows.length ? (rows.length - 1) * step + tall : 0 };
}

/** A cell with a point at the top and round corners, `inside` its edge by so much. */
export function hexagon(width: number, height: number, inside = 0, round = 0.17): string {
  const [w, h] = [width / 2 - inside, height / 2 - inside];
  const corners = [[0, -h], [w, -h / 2], [w, h / 2], [0, h], [-w, h / 2], [-w, -h / 2]].map(([x, y]) => [x + width / 2, y + height / 2]);
  const between = ([a, b]: number[], [c, d]: number[], share: number) => `${(a + (c - a) * share).toFixed(2)} ${(b + (d - b) * share).toFixed(2)}`;
  return `${corners.map((c, i) => `${i ? 'L' : 'M'}${between(c, corners[(i + 5) % 6], round)}Q${c[0].toFixed(2)} ${c[1].toFixed(2)} ${between(c, corners[(i + 1) % 6], round)}`).join('')}Z`;
}
