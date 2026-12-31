import { memo } from 'react';
import { SvgXml } from 'react-native-svg';
import { rock, tallGrass, tree } from './art';
import { across, down, tileAt } from './fern';

/** The island is drawn in pieces, so that a phone only holds what is near. */
export const piece = 7;
const unit = 48;
const isPath = (c: string) => ',g'.includes(c);
/** Always the same for a tile, so that nothing jumps. */
const mix = (at: number, n: number) => ((at * 7919 + n * 104729) % 97) / 97;

function drawPiece(px: number, py: number): string {
  // One more tile all around: things reach over the edge.
  const tiles: { c: string; x: number; y: number; at: number }[] = [];
  for (let y = Math.max(0, py * piece - 1); y <= Math.min(down - 1, (py + 1) * piece); y++) for (let x = Math.max(0, px * piece - 1); x <= Math.min(across - 1, (px + 1) * piece); x++) tiles.push({ c: tileAt(y * across + x), x, y, at: y * across + x });
  const spread = (of: (typeof tiles)[number][], by: number, round: number, color: string, more = '') => (of.length ? `<path fill="${color}" ${more} d="${of.map(({ x, y }) => { const s = unit + 2 * by, r = round; return `M${x * unit - by + r} ${y * unit - by}h${s - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${s - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - s}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - s}a${r} ${r} 0 0 1 ${r} ${-r}z`; }).join('')}${of.map(({ x, y }) => (of.some((t) => t.x === x + 1 && t.y === y) && of.some((t) => t.x === x && t.y === y + 1) && of.some((t) => t.x === x + 1 && t.y === y + 1) ? `M${(x + 1) * unit - round} ${(y + 1) * unit - round}h${2 * round}v${2 * round}h${-2 * round}z` : '')).join('')}"/>` : '');
  const land = tiles.filter((t) => t.c !== '~');
  const beach = land.filter((t) => ':NBSb'.includes(t.c) || (t.y > 28 && '*,'.includes(t.c)));
  const wet = tiles.filter((t) => t.c === 'o');
  const mid = (n: number) => n * unit + unit / 2;
  const way = tiles.filter((t) => t.c === ',' || t.c === 'g').flatMap((t) => [[1, 0], [0, 1], [-1, 0], [0, -1]].flatMap(([dx, dy]) => (isPath(tileAt((t.y + dy) * across + t.x + dx)) ? [`M${mid(t.x)} ${mid(t.y)}l${dx * unit} ${dy * unit}`] : [])));
  const put = (t: (typeof tiles)[number], art: string, size = 1) => `<g transform="translate(${mid(t.x) + (mix(t.at, 1) - 0.5) * 6} ${mid(t.y) + (mix(t.at, 2) - 0.5) * 5}) scale(${size + mix(t.at, 3) * 0.12})">${art}</g>`;
  const waves = tiles.filter((t) => t.c === '~' && mix(t.at, 4) > 0.7).map((t) => `M${mid(t.x) - 12} ${mid(t.y)}q6-5 12 0t12 0`).join('');
  const tufts = tiles.filter((t) => t.c === '.' && mix(t.at, 5) > 0.55).map((t) => `M${mid(t.x) - 9 + mix(t.at, 6) * 14} ${mid(t.y) + 6}q3-8 7 0m2 2q3-6 6 0`).join('');
  const reeds = '<g stroke="#8FB8C4" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"><path d="M-13 14V-6M-4 16V-12M6 14V-7M14 16V-3"/></g><path d="M-13-6v-7M-4-12v-7M6-7v-7M14-3v-7" stroke="#A5744F" stroke-width="5" stroke-linecap="round"/>';
  const standing = tiles.map((t) => (t.c === '#' ? put(t, rock, 1.12) : t.c === 'T' ? put(t, tree, 0.86) : t.c === '"' ? put(t, tallGrass, 1.12) : t.c === 'w' ? put(t, reeds, 0.95) : '')).join('');
  const size = piece * unit;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${px * size - 1} ${py * size - 1} ${size + 2} ${size + 2}"><path d="${waves || 'M0 0'}" stroke="#24404F" stroke-width="2.5" fill="none" stroke-linecap="round"/>${spread(land, 13, 26, '#1D3A48')}${spread(land, 6, 20, '#6E8C94')}${spread(land, 3.5, 18, '#1B3D33')}${spread(beach, 3.5, 18, '#7A6A50')}<path d="${way.join('') || 'M0 0'}" stroke="#5B5340" stroke-width="35" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${way.join('') || 'M0 0'}" stroke="#6E6349" stroke-width="28" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${spread(wet, 9, 24, '#6E8C94')}${spread(wet, 6, 22, '#183140')}<path d="${tufts || 'M0 0'}" stroke="#3C7F64" stroke-width="2.5" fill="none" stroke-linecap="round"/>${standing}</svg>`;
}
const drawn = new Map<string, string>();
export const Land = memo(function Land({ x, y, tile }: { x: number; y: number; tile: number }) {
  const key = `${x},${y}`;
  if (!drawn.has(key)) drawn.set(key, drawPiece(x, y));
  // They overlap by a hair, so that no line shows between two.
  const hair = tile / unit, size = piece * tile + 2 * hair;
  return <SvgXml pointerEvents="none" xml={drawn.get(key)!} width={size} height={size} style={{ position: 'absolute', left: x * piece * tile - hair, top: y * piece * tile - hair }} />;
});
