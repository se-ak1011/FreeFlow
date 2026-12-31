import type { Room } from './mirrors.ts';
import type { Species } from './creatures.ts';

/**
 * Fern Island, seen from above.
 * ~ water, # rock, T tree, . grass, , path, : sand, " long grass, w reeds, o pond, % thorns, * a shell, C a chest, L a lantern to rest at,
 * s a sign, D the cave, g the gate, l its lamps, N Pip, B Bracken, W the watcher, K the Keeper, b the boat, S where one lands.
 */
export const map = [
  '~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~##K##~~~~~~~~',
  '~~~~~~##..,..##~~~~~~',
  '~~~~~##...,...##~~~~~',
  '~~~~##.."",.*..##~~~~',
  '~~~~##.""L,....##~~~~',
  '~~~###....,....###~~~',
  '~~########g########~~',
  '~~#T.....l,l.....T#~~',
  '~##..T....,....T..##~',
  '~#D,,,,,,,,,,,,,..T#~',
  '~##.sT..""L,...,..T#~',
  '~##*..."""",.T.,""T#~',
  '~~#TT....T,T...,""T#~',
  '~~#TTTTTTT%TTTT,TTT#~',
  '~~#T......,..TT,""T#~',
  '~##..""..T,..T.,""T#~',
  '~#C..""".s,..T.,,,T#~',
  '~##..""...,..TTT.WT#~',
  '~~#T......,...TTTTT#~',
  '~~#T*T....,..TTTTTT#~',
  '~~#....L,,,,,,%,,..#~',
  '~~#..""...,..TTwwww#~',
  '~~#T.""...,..T..oow#~',
  '~~#T......,..Tw.ooo#~',
  '~~##..T...,.TTww.o*#~',
  '~~~##.....,.T..C...#~',
  '~~~~##.s..,..T#####~~',
  '~~~~~#....,...#~~~~~~',
  '~~~~::::::,:::::~~~~~',
  '~~~::::::N::::*::~~~~',
  '~~~~:::B:::::::~~~~~~',
  '~~~~~::::S:::~~~~~~~~',
  '~~~~~~~::b::~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~~~',
];
export const across = map[0].length, down = map.length;
export const tileAt = (at: number) => map[Math.floor(at / across)]?.[at % across] ?? '~';
export const find = (tile: string) => { const y = map.findIndex((r) => r.includes(tile)); return y * across + map[y].indexOf(tile); };
export const all = (tile: string) => map.flatMap((r, y) => [...r].flatMap((c, x) => (c === tile ? [y * across + x] : [])));

/** Long grass that belongs together, and who can be met there. The last one of `who` is rare. */
export interface Patch { tiles: number[]; who: Species[]; rare?: Species; level: [number, number] }
export const patches: Patch[] = (() => {
  const seen = new Set<number>();
  const out: Patch[] = [];
  for (const start of [...all('"'), ...all('w')].sort((a, b) => a - b)) {
    if (seen.has(start)) continue;
    const tiles = [start];
    seen.add(start);
    for (const at of tiles) for (const d of [1, -1, across, -across]) if (tileAt(at + d) === tileAt(start) && !seen.has(at + d)) { seen.add(at + d); tiles.push(at + d); }
    const y = Math.floor(start / across), east = start % across > 12;
    out.push({ tiles, ...(tileAt(start) === 'w' ? { who: ['cobble'] as Species[], rare: 'ripple' as const, level: [4, 6] as [number, number] }
      : y < 8 ? { who: ['soot', 'lampwing', 'nettle'] as Species[], level: [7, 8] as [number, number] }
        : y < 14 ? { who: (east ? ['soot'] : ['lampwing', 'soot']) as Species[], level: [4, 6] as [number, number] }
          : east ? { who: ['soot', 'nettle'] as Species[], level: [5, 7] as [number, number] }
            : y > 20 ? { who: ['nettle'] as Species[], level: [2, 3] as [number, number] } : { who: ['lampwing', 'nettle'] as Species[], level: [3, 4] as [number, number] }) });
  }
  return out;
})();

/** Three rooms, one after the other. */
export const cave: Room[] = [
  { rows: ['#.#...', '..#...', '......', '.\\../.', '>\\....', '...D\\#', '\\..#..', '...#..'] },
  { rows: ['......', '.D.c./', '...#..', '#./.\\.', '#..#/\\', '>.\\...', '.#...#', '..../.'] },
  { rows: ['\\.....', '>./...', '#.c...', '...\\/#', '\\#c...', '..///D', '#/.#..', '....#.'] },
];

export const signs: Record<number, string> = {
  [27 * across + 7]: 'Long grass ahead. Somebody lives there, so mind your feet.',
  [17 * across + 9]: 'North: the crossroads, once somebody cuts these thorns. West: my old garden shed. Help yourself.',
  [11 * across + 4]: 'The mirror cave. The light in there has to find its own way out.',
};
