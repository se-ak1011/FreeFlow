import type { Rules, Side } from './rules.ts';

/** Each place is empty (-1) or belongs to a side. */
export interface Reversi { board: number[]; turn: Side; last: number; /** Whoever would be next can't do anything, so the same one goes on. */ passed: boolean }

const ways = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
/** What turns over if this side puts one here. */
export function turned(board: readonly number[], at: number, side: Side): number[] {
  if (board[at] >= 0) return [];
  const out: number[] = [];
  for (const [dx, dy] of ways) {
    let x = at % 8 + dx, y = (at >> 3) + dy;
    const line: number[] = [];
    while (x >= 0 && x < 8 && y >= 0 && y < 8 && board[y * 8 + x] === 1 - side) { line.push(y * 8 + x); x += dx; y += dy; }
    if (line.length && x >= 0 && x < 8 && y >= 0 && y < 8 && board[y * 8 + x] === side) out.push(...line);
  }
  return out;
}
const placesFor = (board: readonly number[], side: Side) => { const out: number[] = []; for (let i = 0; i < 64; i++) if (board[i] < 0 && turned(board, i, side).length) out.push(i); return out; };
export const countOf = (board: readonly number[], side: Side) => board.reduce((n, p) => n + (p === side ? 1 : 0), 0);

const board = Array<number>(64).fill(-1);
[board[27], board[28], board[35], board[36]] = [1, 0, 0, 1];
// Corners are for good, and next to them is dangerous.
const line = [[60, -15, 8, 4], [-15, -25, -3, -2], [8, -3, 3, 1], [4, -2, 1, 1]];
const value = Array.from({ length: 64 }, (_, i) => line[Math.min(i >> 3, 7 - (i >> 3))][Math.min(i % 8, 7 - (i % 8))]);

export const reversi: Rules<Reversi> = {
  start: { board, turn: 0, last: -1, passed: false },
  turn: (s) => s.turn,
  moves: (s) => placesFor(s.board, s.turn),
  play: (s, at) => {
    const next = [...s.board];
    for (const i of turned(next, at, s.turn)) next[i] = s.turn;
    next[at] = s.turn;
    const rival: Side = s.turn ? 0 : 1;
    const passed = !placesFor(next, rival).length && placesFor(next, s.turn).length > 0;
    return { board: next, turn: passed ? s.turn : rival, last: at, passed };
  },
  winner: (s) => { const lead = countOf(s.board, 0) - countOf(s.board, 1); return lead > 0 ? 0 : lead < 0 ? 1 : 2; },
  worth: (s) => {
    let sum = 0, filled = 0;
    for (let i = 0; i < 64; i++) if (s.board[i] >= 0) { filled++; sum += s.board[i] ? -value[i] : value[i]; }
    return filled > 52 ? 10 * (countOf(s.board, 0) - countOf(s.board, 1)) + sum : sum;
  },
};
