import { shuffled, type Chance } from './chance.ts';
import { clues } from './words.ts';

export const size = 9;
export interface Word { word: string; /** Its first cell: row * size + column. */ at: number; down: boolean; /** The small number in that cell. */ number: number }
export interface Crossword { words: Word[]; /** What someone filled in, a space for an empty cell. */ letters: string; /** Cells to look at again, after a check. */ wrong: number[]; /** Words of the last few, so that they don't come back soon. */ seen: string[] }

export const cellsOf = ({ word, at, down }: Pick<Word, 'word' | 'at' | 'down'>) => [...word].map((_, i) => at + i * (down ? size : 1));
export const clueOf = (w: Word) => clues[w.word];

/** The right letters, a space where there is no cell. */
export function answerOf(words: Pick<Word, 'word' | 'at' | 'down'>[]): string {
  const out: string[] = Array(size * size).fill(' ');
  for (const w of words) cellsOf(w).forEach((cell, i) => { out[cell] = w.word[i]; });
  return out.join('');
}

/** How often a word would cross others there, or -1 where it can't stand. */
function crossings(grid: string[], word: string, row: number, column: number, down: boolean): number {
  const [r, c] = down ? [1, 0] : [0, 1];
  const at = (y: number, x: number) => (y < 0 || x < 0 || y >= size || x >= size ? '' : grid[y * size + x]);
  const [endRow, endColumn] = [row + r * word.length, column + c * word.length];
  if (endRow > (down ? size : size - 1) || endColumn > (down ? size - 1 : size)) return -1;
  if (at(row - r, column - c) || at(endRow, endColumn)) return -1;
  let hits = 0;
  for (let i = 0; i < word.length; i++) {
    const y = row + r * i, x = column + c * i, there = at(y, x);
    // Two letters in a row that are there already are a word of their own.
    if (there) { if (there !== word[i] || (i && at(y - r, x - c))) return -1; hits++; continue; }
    // Beside a new letter there must be nothing, or it would make a word that isn't one.
    if (at(y + c, x + r) || at(y - c, x - r)) return -1;
  }
  return hits;
}

function attempt(bank: string[], most: number, chance: Chance): Omit<Word, 'number'>[] {
  const grid: string[] = Array(size * size).fill('');
  const placed: Omit<Word, 'number'>[] = [];
  const put = (word: string, at: number, down: boolean) => { placed.push({ word, at, down }); cellsOf({ word, at, down }).forEach((cell, i) => { grid[cell] = word[i]; }); };
  const first = bank.find((w) => w.length >= 6)!;
  put(first, Math.floor(size / 2) * size + Math.floor((size - first.length) / 2), false);
  for (const word of bank) {
    if (placed.length >= most) break;
    if (placed.some((p) => p.word === word)) continue;
    let best = 0, spots: [number, boolean][] = [];
    for (const down of [true, false]) for (let at = 0; at < size * size; at++) {
      const hits = crossings(grid, word, Math.floor(at / size), at % size, down);
      if (hits < 1 || hits < best) continue;
      if (hits > best) { best = hits; spots = []; }
      spots.push([at, down]);
    }
    if (spots.length) put(word, ...spots[Math.floor(chance() * spots.length)]);
  }
  return placed;
}

const wanted = 10;
/** A new one: the fullest of a few tries. */
export function newCrossword(seen: string[] = [], chance: Chance = Math.random): Crossword {
  const fresh = Object.keys(clues).filter((w) => w.length <= size && !seen.includes(w));
  let best: Omit<Word, 'number'>[] = [];
  let score = -1;
  for (let i = 0; i < 12; i++) {
    const words = attempt(shuffled(fresh, chance).slice(0, 110), wanted, chance);
    const letters = words.reduce((n, w) => n + w.word.length, 0);
    const crossed = letters - answerOf(words).replaceAll(' ', '').length;
    if (words.length * 3 + crossed > score) { best = words; score = words.length * 3 + crossed; }
  }
  const starts = [...new Set(best.map((w) => w.at))].sort((a, b) => a - b);
  const words = best.map((w) => ({ ...w, number: starts.indexOf(w.at) + 1 })).sort((a, b) => a.number - b.number || Number(a.down) - Number(b.down));
  return { words, letters: ' '.repeat(size * size), wrong: [], seen: [...words.map((w) => w.word), ...seen].slice(0, 80) };
}

export function type(game: Crossword, cell: number, letter: string): Crossword {
  return { ...game, letters: game.letters.slice(0, cell) + letter + game.letters.slice(cell + 1), wrong: game.wrong.filter((c) => c !== cell) };
}
/** Marks the letters that aren't right. */
export function check(game: Crossword): Crossword {
  const answer = answerOf(game.words);
  return { ...game, wrong: [...answer].flatMap((l, i) => (l !== ' ' && game.letters[i] !== ' ' && game.letters[i] !== l ? [i] : [])) };
}
export const full = (game: Crossword) => [...answerOf(game.words)].every((l, i) => l === ' ' || game.letters[i] !== ' ');
export const right = (game: Crossword) => game.letters === answerOf(game.words);
/** Which word a cell belongs to, preferably in the direction someone is going. */
export function wordAt(game: Crossword, cell: number, down: boolean): number {
  const fits = game.words.flatMap((w, i) => (cellsOf(w).includes(cell) ? [i] : []));
  return fits.find((i) => game.words[i].down === down) ?? fits[0] ?? -1;
}
