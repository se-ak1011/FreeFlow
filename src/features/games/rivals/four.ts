import type { Rules, Side } from './rules.ts';

export const across = 7, high = 6;
/** Each place is empty (-1) or belongs to a side. The first row is the top one. */
export interface Four { board: number[]; turn: Side; row: number[] | null }

const rows: number[][] = [];
for (let y = 0; y < high; y++) for (let x = 0; x < across; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
  const [ex, ey] = [x + 3 * dx, y + 3 * dy];
  if (ex < across && ey < high && ey >= 0) rows.push([0, 1, 2, 3].map((i) => (y + i * dy) * across + x + i * dx));
}
/** Where a piece ends up in this column, or -1 if it is full. */
export function lands(board: readonly number[], column: number) {
  for (let y = high - 1; y >= 0; y--) if (board[y * across + column] < 0) return y * across + column;
  return -1;
}

/** Four in a row: a move is a column. */
export const four: Rules<Four> = {
  start: { board: Array<number>(across * high).fill(-1), turn: 0, row: null },
  turn: (s) => s.turn,
  moves: (s) => (s.row ? [] : [3, 2, 4, 1, 5, 0, 6].filter((c) => s.board[c] < 0)),
  play: (s, column) => {
    const board = [...s.board];
    const at = lands(board, column);
    board[at] = s.turn;
    return { board, turn: s.turn ? 0 : 1, row: rows.find((r) => r.includes(at) && r.every((i) => board[i] === s.turn)) ?? null };
  },
  winner: (s) => (s.row ? (s.board[s.row[0]] as Side) : 2),
  worth: ({ board }) => {
    let sum = 0;
    for (const row of rows) {
      let mine = 0, theirs = 0;
      for (const i of row) if (board[i] === 0) mine++; else if (board[i] === 1) theirs++;
      if (!theirs) sum += [0, 1, 6, 30, 0][mine]; else if (!mine) sum -= [0, 1, 6, 30, 0][theirs];
    }
    return sum;
  },
};
