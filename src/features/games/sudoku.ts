import { shuffled, type Chance, type Level } from './chance.ts';

/** 81 cells, row after row. 0 is an empty one. */
export type Grid = number[];
export interface Sudoku {
  level: Level;
  /** What it started with, and can't be changed. */
  given: Grid;
  answer: Grid;
  values: Grid;
  /** Small numbers someone pencilled in, as bits: 1 << number. */
  notes: number[];
}

const cells = Array.from({ length: 81 }, (_, i) => i);
const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const rowOf = (i: number) => Math.floor(i / 9);
export const columnOf = (i: number) => i % 9;
export const boxOf = (i: number) => Math.floor(rowOf(i) / 3) * 3 + Math.floor(columnOf(i) / 3);
export const together = (a: number, b: number) => rowOf(a) === rowOf(b) || columnOf(a) === columnOf(b) || boxOf(a) === boxOf(b);
const others = cells.map((i) => cells.filter((j) => j !== i && together(i, j)));

/** How many ways there are to finish it, up to `limit`. The cell with the fewest choices goes first, which keeps it quick. */
function solve(grid: Grid, limit: number, order: readonly number[] = digits): { count: number; first: Grid | null } {
  const rows = Array<number>(9).fill(0), columns = Array<number>(9).fill(0), boxes = Array<number>(9).fill(0);
  const now = [...grid];
  for (const i of cells) if (now[i]) { const bit = 1 << now[i]; rows[rowOf(i)] |= bit; columns[columnOf(i)] |= bit; boxes[boxOf(i)] |= bit; }
  let count = 0;
  let first: Grid | null = null;
  const go = () => {
    let best = -1, fewest = 10, used = 0;
    for (const i of cells) {
      if (now[i]) continue;
      const taken = rows[rowOf(i)] | columns[columnOf(i)] | boxes[boxOf(i)];
      let free = 0;
      for (const d of digits) if (!(taken & (1 << d))) free++;
      if (free < fewest) { best = i; fewest = free; used = taken; if (free < 2) break; }
    }
    if (best < 0) { count++; first ??= [...now]; return; }
    for (const d of order) {
      const bit = 1 << d;
      if (used & bit) continue;
      now[best] = d; rows[rowOf(best)] |= bit; columns[columnOf(best)] |= bit; boxes[boxOf(best)] |= bit;
      go();
      now[best] = 0; rows[rowOf(best)] &= ~bit; columns[columnOf(best)] &= ~bit; boxes[boxOf(best)] &= ~bit;
      if (count >= limit) return;
    }
  };
  go();
  return { count, first };
}
export const waysToFinish = (grid: Grid, limit = 2) => solve(grid, limit).count;

/** How many numbers are there from the start. */
const givens: Record<Level, number> = { gentle: 44, medium: 35, tricky: 28 };

/** A new one, with exactly one answer. */
export function newSudoku(level: Level, chance: Chance = Math.random): Sudoku {
  const start: Grid = Array(81).fill(0);
  // Three boxes that don't touch each other can be filled in any way, which makes every one different.
  for (const box of [0, 4, 8]) shuffled(digits, chance).forEach((d, n) => { start[cells.filter((i) => boxOf(i) === box)[n]] = d; });
  const answer = solve(start, 1, shuffled(digits, chance)).first!;
  const given = [...answer];
  let left = 81;
  // Two at a time, opposite each other, as in a newspaper.
  for (const i of shuffled(cells.slice(0, 41), chance)) {
    const pair = i === 40 ? [40] : [i, 80 - i];
    if (left - pair.length < givens[level]) continue;
    pair.forEach((j) => { given[j] = 0; });
    if (waysToFinish(given) === 1) left -= pair.length;
    else pair.forEach((j) => { given[j] = answer[j]; });
  }
  return { level, given, answer, values: [...given], notes: Array(81).fill(0) };
}

/** Puts a number in, or takes it out if it was there. It is also rubbed out of the small numbers around it. */
export function write(game: Sudoku, at: number, digit: number): Sudoku {
  if (game.given[at]) return game;
  const values = [...game.values], notes = [...game.notes];
  values[at] = values[at] === digit ? 0 : digit;
  if (values[at]) { notes[at] = 0; for (const j of others[at]) notes[j] &= ~(1 << digit); }
  return { ...game, values, notes };
}
export function pencil(game: Sudoku, at: number, digit: number): Sudoku {
  if (game.given[at] || game.values[at]) return game;
  const notes = [...game.notes];
  notes[at] ^= 1 << digit;
  return { ...game, notes };
}
export function rubOut(game: Sudoku, at: number): Sudoku {
  if (game.given[at]) return game;
  const values = [...game.values], notes = [...game.notes];
  values[at] = 0; notes[at] = 0;
  return { ...game, values, notes };
}
/** The right number for one cell: the chosen one if it still needs one, otherwise one that is wrong or empty. */
export function show(game: Sudoku, at: number | null): { game: Sudoku; at: number } | null {
  const needs = (i: number) => game.values[i] !== game.answer[i];
  const cell = at !== null && needs(at) ? at : cells.find((i) => game.values[i] && needs(i)) ?? cells.find(needs);
  if (cell === undefined) return null;
  return { game: write({ ...game, values: game.values.map((v, i) => (i === cell ? 0 : v)) }, cell, game.answer[cell]), at: cell };
}
/** Cells with a number that is already in the same row, column or box. */
export const clashes = (values: Grid) => new Set(cells.filter((i) => values[i] && others[i].some((j) => values[j] === values[i])));
export const solved = (game: Sudoku) => game.values.every((v, i) => v === game.answer[i]);
/** Which numbers are all there. */
export const finished = (values: Grid) => digits.filter((d) => values.filter((v) => v === d).length >= 9);
