/** Words that lie on the things in a room: every point of every letter goes where that spot of the page, the tub or the sign is in the picture. Plain sums, so it can be tested without a phone. */
export interface Surface { /** How wide it is for its height. */ a: number; /** Steps across. */ n: number; /** Its points in the picture, row by row, x and y. */ p: number[] }
/** How far a letter moves the next one on, and its outline. One letter is a thousand high. */
export type Glyphs = Record<string, [number, string]>;
export interface Words {
  text: string;
  /** From the left, as a part of the width. */ x: number;
  /** The line it stands on, as a part of the height. */ y: number;
  /** As a part of the height. */ size: number;
  align?: 'left' | 'middle' | 'right';
  /** No wider than this part of the width: smaller first, and then cut off. */ max?: number;
  color: string;
}

/** Where a spot of it is in the picture. Outside of it, its edge goes on straight. */
export function spot({ n, p }: Surface, u: number, v: number): [number, number] {
  const wide = n + 1;
  const m = p.length / 2 / wide - 1;
  const [i, j] = [Math.max(0, Math.min(n - 1, Math.floor(u * n))), Math.max(0, Math.min(m - 1, Math.floor(v * m)))];
  const [s, t] = [u * n - i, v * m - j];
  const at = (k: 0 | 1) => {
    const [a, b, c, d] = [j * wide + i, j * wide + i + 1, (j + 1) * wide + i, (j + 1) * wide + i + 1].map((q) => p[q * 2 + k]);
    return (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t;
  };
  return [at(0), at(1)];
}

/** What a letter is drawn as, if there is no drawing of it: without its accent, or not at all, like a small picture in a name. */
const known = (text: string, glyphs: Glyphs) => [...text.replace(/\s+/g, ' ')].map((c) => (glyphs[c] ? c : glyphs[c.normalize('NFD')[0]] ? c.normalize('NFD')[0] : '')).join('').replace(/ {2,}/g, ' ').trim();
const wide = (text: string, glyphs: Glyphs) => [...text].reduce((sum, c) => sum + glyphs[c][0], 0) / 1000;

/** The smallest the letters get before the words are cut off. */
const least = 0.78;
/** The words as they fit, and how large. */
export function fit(text: string, size: number, room: number, glyphs: Glyphs): { text: string; size: number } {
  const all = known(text, glyphs);
  const full = wide(all, glyphs) * size;
  if (full <= room) return { text: all, size };
  if (full * least <= room) return { text: all, size: (size * room) / full };
  let cut = all;
  while (cut && wide(`${cut}…`, glyphs) * size * least > room) cut = cut.slice(0, -1).trimEnd();
  return { text: cut ? `${cut}…` : '', size: size * least };
}

/** The outline of the words, where they are in the picture. */
export function outline(surface: Surface, { text, x, y, size, align = 'left', max = 1 }: Omit<Words, 'color'>, glyphs: Glyphs): string {
  const fits = fit(text, size, max * surface.a, glyphs);
  const length = wide(fits.text, glyphs) * fits.size;
  let left = x * surface.a - (align === 'middle' ? length / 2 : align === 'right' ? length : 0);
  let drawn = '';
  for (const c of fits.text) {
    const [step, shape] = glyphs[c];
    let first: number | null = null;
    for (const part of shape.split(' ')) {
      if (!part) continue;
      if (/[A-Z]/.test(part)) { drawn += part; continue; }
      if (first === null) { first = Number(part); continue; }
      const [px, py] = spot(surface, (left + (first / 1000) * fits.size) / surface.a, y + (Number(part) / 1000) * fits.size);
      drawn += `${px.toFixed(1)} ${py.toFixed(1)} `;
      first = null;
    }
    left += (step / 1000) * fits.size;
  }
  return drawn;
}

/** The box around it in the picture, a little wider for what hangs over the edge. */
export function around({ p }: Surface, over = 0): { x: number; y: number; width: number; height: number } {
  const xs = p.filter((_, i) => i % 2 === 0);
  const ys = p.filter((_, i) => i % 2 === 1);
  const [x, y] = [Math.min(...xs) - over, Math.min(...ys) - over];
  return { x, y, width: Math.max(...xs) + over - x, height: Math.max(...ys) + over - y };
}
