import type { Cell } from './comb.ts';

const tallOf = (one: number) => one * 1.15;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
/** Degrees from the top or the bottom. Nothing lies further to the side: the less far, the wider the wheel can be, if there is the height for it. */
const sides = [54, 57, 60, 63, 66];
const widest = 48;

/** Where on the circle each cell is, clockwise from the top. */
function anglesOf(count: number, furthest: number) {
  const row = (n: number) => { const step = n > 1 ? Math.min(widest, (2 * furthest) / (n - 1)) : 0; return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step); };
  const [top, low] = [row(Math.ceil(count / 2)), row(Math.floor(count / 2)).map((a) => a + 180)];
  const middle = Math.floor(top.length / 2);
  return [...top.slice(middle), ...low, ...top.slice(0, middle)];
}

interface Orbit { size: number; clock: { x: number; y: number }; cells: Cell[]; /** Where each one is, from the top. */ angles: number[]; height: number }
/** A wheel in a ring of cells, clockwise from the top, as large as the room allows. */
export const orbit = (count: number, width: number, room: number): Orbit => sides.map((side) => lay(count, width, room, side)).reduce((best, o) => (o.size > best.size + 1 ? o : best));

function lay(count: number, width: number, room: number, side: number): Orbit {
  const angles = anglesOf(count, side);
  const wide = Math.max(0.5, ...angles.map((a) => Math.abs(Math.sin(radians(a)))));
  const tip = Math.max(0.5, ...angles.map((a) => Math.abs(Math.cos(radians(a)))));
  const full = Math.min(width, 470);
  const radius = (one: number) => Math.min((full - one) / 2 / wide, (room - tallOf(one)) / 2 / tip);
  const close = (one: number) => { const step = Math.min(...angles.map((a, i) => { const next = Math.abs(a - angles[(i + 1) % count]) % 360; return Math.min(next, 360 - next); })); return count > 1 && 2 * radius(one) * Math.sin(radians(step / 2)) < one * 1.06; };
  let one = Math.min(88, Math.round(full * 0.182));
  while (one > 50 && close(one)) one -= 1;
  const r = radius(one);
  const tall = tallOf(one);
  const size = Math.max(0, 2 * (r - tall / 2 - 3));
  const places = angles.map((a) => ({ x: r * Math.sin(radians(a)), y: -r * Math.cos(radians(a)) }));
  const top = Math.max(size / 2, ...places.map((p) => tall / 2 - p.y));
  const low = Math.max(size / 2, ...places.map((p) => tall / 2 + p.y));
  return {
    size, angles, height: top + low, clock: { x: (width - size) / 2, y: top - size / 2 },
    cells: places.map((p) => ({ x: width / 2 + p.x - one / 2, y: top + p.y - tall / 2, width: one, height: tall })),
  };
}

/** In the order of a colour wheel, starting with what someone has first. What has no colour comes last. */
export function byHue<C>(cells: C[], hueOf: (cell: C) => number | null): C[] {
  const start = (cells[0] && hueOf(cells[0])) ?? 0;
  const at = (c: C) => { const hue = hueOf(c); return hue === null ? 400 : (hue - start + 360) % 360; };
  return cells.map((c, i) => ({ c, i, at: at(c) })).sort((a, b) => a.at - b.at || a.i - b.i).map(({ c }) => c);
}
