export interface Place { x: number; y: number; width: number; height: number }
const [largest, least] = [72, 56];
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

/** A cell with a point at the top and round corners, `inside` its edge by so much. */
export function hexagon(width: number, height: number, inside = 0, round = 0.17): string {
  const [w, h] = [width / 2 - inside, height / 2 - inside];
  const corners = [[0, -h], [w, -h / 2], [w, h / 2], [0, h], [-w, h / 2], [-w, -h / 2]].map(([x, y]) => [x + width / 2, y + height / 2]);
  const between = ([a, b]: number[], [c, d]: number[], share: number) => `${(a + (c - a) * share).toFixed(2)} ${(b + (d - b) * share).toFixed(2)}`;
  return `${corners.map((c, i) => `${i ? 'L' : 'M'}${between(c, corners[(i + 5) % 6], round)}Q${c[0].toFixed(2)} ${c[1].toFixed(2)} ${between(c, corners[(i + 1) % 6], round)}`).join('')}Z`;
}
