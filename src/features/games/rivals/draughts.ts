import type { Rules, Side } from './rules.ts';

/** 1 is a man of side 0 and 2 a king, -1 and -2 are those of side 1. Side 0 begins at the bottom. */
export interface Draughts { board: number[]; turn: Side; /** In the middle of taking several: only this one goes on. */ must: number; /** Moves since something was taken or a man moved. */ quiet: number; last: number }

const board = Array.from({ length: 64 }, (_, i) => ((i >> 3) + i) % 2 ? (i < 24 ? -1 : i >= 40 ? 1 : 0) : 0);
const sideOf = (piece: number): Side | -1 => (piece > 0 ? 0 : piece < 0 ? 1 : -1);

function from(s: Draughts, at: number, takes: boolean): number[] {
  const piece = s.board[at];
  const out: number[] = [];
  for (const dy of [-1, 1]) {
    // Men only go forward.
    if (Math.abs(piece) === 1 && dy !== (piece > 0 ? -1 : 1)) continue;
    for (const dx of [-1, 1]) {
      const [x, y] = [at % 8 + dx, (at >> 3) + dy];
      if (x < 0 || x > 7 || y < 0 || y > 7) continue;
      const there = s.board[y * 8 + x];
      if (!takes) { if (!there) out.push(at * 64 + y * 8 + x); continue; }
      const [bx, by] = [x + dx, y + dy];
      if (there * piece < 0 && bx >= 0 && bx < 8 && by >= 0 && by < 8 && !s.board[by * 8 + bx]) out.push(at * 64 + by * 8 + bx);
    }
  }
  return out;
}
function all(s: Draughts, takes: boolean) {
  const out: number[] = [];
  for (let i = 0; i < 64; i++) if (sideOf(s.board[i]) === s.turn) out.push(...from(s, i, takes));
  return out;
}
export const takes = (move: number) => Math.abs((move >> 6 >> 3) - ((move & 63) >> 3)) === 2;

/** A move is where from times 64, plus where to. Whoever can take something has to. */
export const draughts: Rules<Draughts> = {
  start: { board, turn: 0, must: -1, quiet: 0, last: -1 },
  turn: (s) => s.turn,
  moves: (s) => {
    if (s.quiet >= 80) return [];
    if (s.must >= 0) return from(s, s.must, true);
    const taking = all(s, true);
    return taking.length ? taking : all(s, false);
  },
  play: (s, move) => {
    const [a, b] = [move >> 6, move & 63];
    const next = [...s.board];
    const piece = next[a];
    const crowned = Math.abs(piece) === 1 && (b >> 3) === (piece > 0 ? 0 : 7);
    next[a] = 0;
    next[b] = crowned ? piece * 2 : piece;
    const taken = takes(move);
    if (taken) next[(a + b) / 2] = 0;
    const after: Draughts = { board: next, turn: s.turn, must: b, quiet: taken || Math.abs(piece) === 1 ? 0 : s.quiet + 1, last: move };
    // A new king waits for the next turn.
    if (taken && !crowned && from(after, b, true).length) return after;
    return { ...after, turn: s.turn ? 0 : 1, must: -1 };
  },
  winner: (s) => (s.quiet >= 80 ? 2 : s.turn ? 0 : 1),
  worth: (s) => {
    let sum = 0;
    for (let i = 0; i < 64; i++) {
      const p = s.board[i];
      if (!p) continue;
      const y = i >> 3;
      const middle = Math.min(i % 8, 7 - i % 8) + Math.min(y, 7 - y);
      sum += p === 1 ? 100 + 3 * (7 - y) + middle + (y === 7 ? 6 : 0) : p === -1 ? -100 - 3 * y - middle - (y === 0 ? 6 : 0) : p > 0 ? 170 + 2 * middle : -170 - 2 * middle;
    }
    return sum;
  },
  noisy: (_, move) => takes(move),
  looks: (s) => `${s.turn}${s.must}${s.board.join('')}`,
};
