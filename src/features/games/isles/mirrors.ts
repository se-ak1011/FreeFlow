/** Mirrors in a cave: `/` and `\` can be turned. The light starts at an arrow, has to cross every crystal `c` and end at the door `D`. Stones `#` stop it. */
export interface Room { rows: string[] }
export const wide = 6, tall = 8;
const ways: Record<string, [number, number]> = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };
export const cellsOf = (room: Room) => room.rows.join('');
export const mirrorsOf = (room: Room) => [...cellsOf(room)].flatMap((c, i) => (c === '/' || c === '\\' ? [i] : []));

/** `turned`: the mirrors that aren't as they were found. */
export function shine(room: Room, turned: readonly number[]): { path: number[]; open: boolean; crystals: number[] } {
  const cells = cellsOf(room);
  let at = [...cells].findIndex((c) => c in ways);
  let [dx, dy] = ways[cells[at]];
  const path = [at], crystals: number[] = [];
  // In a circle it would never end.
  for (let n = 0; n < 200; n++) {
    const [x, y] = [at % wide + dx, Math.floor(at / wide) + dy];
    if (x < 0 || y < 0 || x >= wide || y >= tall) break;
    at = y * wide + x;
    const c = cells[at];
    if (c === '#' || c in ways) break;
    path.push(at);
    if (c === 'c' && !crystals.includes(at)) crystals.push(at);
    if (c === 'D') return { path, crystals, open: crystals.length === [...cells].filter((k) => k === 'c').length };
    if (c === '/' || c === '\\') [dx, dy] = (c === '/') !== turned.includes(at) ? [-dy, -dx] : [dy, dx];
  }
  return { path, crystals, open: false };
}
/** The fewest mirrors to turn from how they were found. */
export function solve(room: Room): number[] | null {
  const mirrors = mirrorsOf(room);
  let best: number[] | null = null;
  for (let mask = 0; mask < 1 << mirrors.length; mask++) {
    const turned = mirrors.filter((_, i) => mask & (1 << i));
    if ((!best || turned.length < best.length) && shine(room, turned).open) best = turned;
  }
  return best;
}
