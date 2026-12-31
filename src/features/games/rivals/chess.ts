import type { Rules, Side } from './rules.ts';

/** 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king. Below zero are those of side 1. The first place is the corner at the top left, with side 0 at the bottom. */
export interface Chess { board: number[]; turn: Side; /** Who can still castle: 1 and 2 are side 0, short and long, 4 and 8 side 1. */ castle: number; /** Behind a pawn that has just gone two steps. */ passing: number; quiet: number; last: number }

const back = [4, 2, 3, 5, 6, 3, 2, 4];
const start = [...back.map((p) => -p), ...Array<number>(8).fill(-1), ...Array<number>(32).fill(0), ...Array<number>(8).fill(1), ...back];
const straight = [[1, 0], [-1, 0], [0, 1], [0, -1]], across = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const jumps = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const on = (x: number, y: number) => x >= 0 && x < 8 && y >= 0 && y < 8;

/** Whether `side` could take what is here. */
export function attacked(board: readonly number[], at: number, side: Side): boolean {
  const s = side ? -1 : 1, x = at & 7, y = at >> 3;
  for (const dx of [-1, 1]) if (on(x + dx, y + s) && board[(y + s) * 8 + x + dx] === s) return true;
  for (const [dx, dy] of jumps) if (on(x + dx, y + dy) && board[(y + dy) * 8 + x + dx] === 2 * s) return true;
  for (const [ways, piece] of [[straight, 4], [across, 3]] as const) for (const [dx, dy] of ways) {
    for (let i = 1, a = x + dx, b = y + dy; on(a, b); i++, a += dx, b += dy) {
      const p = board[b * 8 + a] * s;
      if (!p) continue;
      if (p === piece || p === 5 || (p === 6 && i === 1)) return true;
      break;
    }
  }
  return false;
}
export const inCheck = (s: Chess) => attacked(s.board, s.board.indexOf(s.turn ? -6 : 6), s.turn ? 0 : 1);

function reach(s: Chess): number[] {
  const { board, turn } = s, me = turn ? -1 : 1, out: number[] = [];
  for (let at = 0; at < 64; at++) {
    const piece = board[at] * me;
    if (piece <= 0) continue;
    const x = at & 7, y = at >> 3;
    const go = (to: number) => out.push(at * 64 + to);
    if (piece === 1) {
      const ahead = at - 8 * me;
      if (!board[ahead]) { go(ahead); if (y === (turn ? 1 : 6) && !board[ahead - 8 * me]) go(ahead - 8 * me); }
      for (const dx of [-1, 1]) if (on(x + dx, y - me) && (board[ahead + dx] * me < 0 || ahead + dx === s.passing)) go(ahead + dx);
    } else if (piece === 2 || piece === 6) {
      for (const [dx, dy] of piece === 2 ? jumps : [...straight, ...across]) if (on(x + dx, y + dy) && board[(y + dy) * 8 + x + dx] * me <= 0) go((y + dy) * 8 + x + dx);
      if (piece === 6) {
        const rival: Side = turn ? 0 : 1, can = turn ? s.castle >> 2 : s.castle;
        if (can & 3 && !attacked(board, at, rival)) {
          if (can & 1 && !board[at + 1] && !board[at + 2] && !attacked(board, at + 1, rival)) go(at + 2);
          if (can & 2 && !board[at - 1] && !board[at - 2] && !board[at - 3] && !attacked(board, at - 1, rival)) go(at - 2);
        }
      }
    } else for (const [dx, dy] of piece === 3 ? across : piece === 4 ? straight : [...straight, ...across]) {
      for (let a = x + dx, b = y + dy; on(a, b); a += dx, b += dy) {
        const p = board[b * 8 + a] * me;
        if (p <= 0) go(b * 8 + a);
        if (p) break;
      }
    }
  }
  return out;
}
/** Castling isn't possible any more once something left these places, or was taken there. */
const keeps = (at: number) => (at === 60 ? ~3 : at === 4 ? ~12 : at === 63 ? ~1 : at === 56 ? ~2 : at === 7 ? ~4 : at === 0 ? ~8 : ~0);

function play(s: Chess, move: number): Chess {
  const a = move >> 6, b = move & 63, board = [...s.board], piece = board[a], pawn = piece === 1 || piece === -1;
  const taken = board[b] !== 0;
  board[a] = 0;
  // At the other end a pawn is a queen.
  board[b] = pawn && (b < 8 || b > 55) ? piece * 5 : piece;
  if (pawn && b === s.passing) board[b + (piece > 0 ? 8 : -8)] = 0;
  if ((piece === 6 || piece === -6) && Math.abs(a - b) === 2) { const [r, t] = b > a ? [b + 1, b - 1] : [b - 2, b + 1]; board[t] = board[r]; board[r] = 0; }
  return { board, turn: s.turn ? 0 : 1, castle: s.castle & keeps(a) & keeps(b), passing: pawn && Math.abs(a - b) === 16 ? (a + b) / 2 : -1, quiet: pawn || taken ? 0 : s.quiet + 1, last: move };
}
/** Two kings alone, or with only a knight or bishop, can't win any more. */
const bare = (board: readonly number[]) => { let small = 0; for (const p of board) if (p && Math.abs(p) !== 6) { if (Math.abs(p) !== 2 && Math.abs(p) !== 3) return false; if (++small > 1) return false; } return true; };

const price = [0, 100, 310, 325, 500, 900, 0];
export const chess: Rules<Chess> = {
  start: { board: start, turn: 0, castle: 15, passing: -1, quiet: 0, last: -1 },
  turn: (s) => s.turn,
  moves: (s) => (s.quiet >= 100 || bare(s.board) ? [] : reach(s).filter((m) => { const next = play(s, m); return !attacked(next.board, next.board.indexOf(s.turn ? -6 : 6), next.turn); })),
  play,
  winner: (s) => (s.quiet >= 100 || bare(s.board) || !inCheck(s) ? 2 : s.turn ? 0 : 1),
  worth: ({ board }) => {
    let sum = 0, big = 0;
    for (const p of board) if (p > 1 && p < 6 || p < -1 && p > -6) big++;
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (!p) continue;
      const kind = Math.abs(p), x = i & 7, y = p > 0 ? i >> 3 : 7 - (i >> 3);
      const middle = Math.min(x, 7 - x) + Math.min(y, 7 - y);
      const place = kind === 1 ? (big > 6 ? 0 : 4) * (6 - y) + (x > 1 && x < 6 ? 5 * (6 - y) : 6 - y) : kind === 6 ? (big > 5 ? (y === 7 ? (x === 6 || x === 2 ? 30 : x === 4 ? 5 : 10) : -20) : 5 * middle) : kind === 2 ? 7 * middle - 20 : kind === 3 ? 4 * middle - 8 : kind === 5 ? middle : y === 1 ? 15 : x > 2 && x < 5 ? 5 : 0;
      sum += p > 0 ? price[kind] + place : -price[kind] - place;
    }
    return sum;
  },
  noisy: (s, move) => s.board[move & 63] !== 0,
  looks: (s) => `${s.turn},${s.castle},${s.passing},${s.board.join()}`,
};
