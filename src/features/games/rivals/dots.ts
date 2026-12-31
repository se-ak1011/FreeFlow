import type { Rules, Side } from './rules.ts';

/** Boxes across and down. */
export const boxes = 5;
const flat = boxes * (boxes + 1);
/** Lines: first those that lie, row by row, then those that stand. */
export const lineCount = 2 * flat;
/** Where a line is: the dot it starts at, and whether it lies. */
export const lineAt = (line: number) => (line < flat ? { x: line % boxes, y: Math.floor(line / boxes), lies: true } : { x: (line - flat) % (boxes + 1), y: Math.floor((line - flat) / (boxes + 1)), lies: false });
const around = (box: number) => { const [x, y] = [box % boxes, Math.floor(box / boxes)]; return [y * boxes + x, (y + 1) * boxes + x, flat + y * (boxes + 1) + x, flat + y * (boxes + 1) + x + 1]; };
const sides = Array.from({ length: boxes * boxes }, (_, i) => around(i));
const touching = Array.from({ length: lineCount }, (_, l) => sides.flatMap((s, i) => (s.includes(l) ? [i] : [])));

/** -1 is not drawn yet, or belongs to nobody yet. */
export interface Dots { lines: number[]; boxes: number[]; turn: Side; last: number }
export const won = (s: Dots, side: Side) => s.boxes.reduce((n, b) => n + (b === side ? 1 : 0), 0);
const closes = (s: Dots, line: number) => touching[line].filter((b) => sides[b].every((l) => l === line || s.lines[l] >= 0));

/** Dots and boxes: whoever closes a box has it, and goes again. */
export const dots: Rules<Dots> = {
  start: { lines: Array<number>(lineCount).fill(-1), boxes: Array<number>(boxes * boxes).fill(-1), turn: 0, last: -1 },
  turn: (s) => s.turn,
  moves: (s) => s.lines.flatMap((l, i) => (l < 0 ? [i] : [])),
  play: (s, line) => {
    const closed = closes(s, line);
    const [lines, own] = [[...s.lines], [...s.boxes]];
    lines[line] = s.turn;
    for (const b of closed) own[b] = s.turn;
    return { lines, boxes: own, turn: closed.length ? s.turn : s.turn ? 0 : 1, last: line };
  },
  winner: (s) => (won(s, 0) > won(s, 1) ? 0 : 1),
  worth: (s) => won(s, 0) - won(s, 1),
  noisy: (s, line) => closes(s, line).length > 0,
};
