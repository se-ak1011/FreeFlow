import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seeded, type Level } from '../chance.ts';
import { attacked, chess, type Chess } from './chess.ts';
import { dots, lineCount } from './dots.ts';
import { draughts, type Draughts } from './draughts.ts';
import { four } from './four.ts';
import { reversi } from './reversi.ts';
import { replay, type Rules, type Side } from './rules.ts';
import { aim, fleet, sea, ships, sunk } from './sea.ts';
import { think } from './think.ts';

const ways = (s: Chess, left: number): number => (left ? chess.moves(s).reduce((n, m) => n + ways(chess.play(s, m), left - 1), 0) : 1);
const board = (text: string) => text.split('/').flatMap((row) => [...row].flatMap((c) => (/\d/.test(c) ? Array<number>(+c).fill(0) : [' PNBRQK'.indexOf(c.toUpperCase()) * (c === c.toUpperCase() ? 1 : -1)])));
const at = (fen: string, castle = 0, turn: Side = 0): Chess => ({ board: board(fen), turn, castle, passing: -1, quiet: 0, last: -1 });

test('chess has as many ways to go on as everybody else counts', () => {
  assert.deepEqual([1, 2, 3].map((n) => ways(chess.start, n)), [20, 400, 8902]);
  // Known positions: castling and pins, en passant with rooks behind. No pawn gets to the end this soon.
  assert.deepEqual([1, 2].map((n) => ways(at('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R', 15), n)), [48, 2039]);
  assert.deepEqual([1, 2, 3].map((n) => ways(at('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8'), n)), [14, 191, 2812]);
});
test('chess ends with mate, stalemate or too little left', () => {
  const fool = [[53, 45], [12, 28], [54, 38], [3, 39]].map(([a, b]) => a * 64 + b);
  assert.deepEqual([replay(chess, fool).result, replay(chess, fool).count], [1, 4]);
  const stuck = at('k7/2Q5/1K6/8/8/8/8/8', 0, 1);
  assert.deepEqual([chess.moves(stuck).length, chess.winner(stuck), attacked(stuck.board, 0, 0)], [0, 2, false]);
  assert.equal(chess.moves(at('k7/8/1K6/8/8/8/8/6N1')).length, 0);
  const queen = chess.play(at('8/P6k/8/8/8/8/8/K7'), 8 * 64);
  assert.equal(queen.board[0], 5);
  const dance = [[62, 45], [6, 21], [45, 62], [21, 6]].map(([a, b]) => a * 64 + b);
  assert.equal(replay(chess, [...dance, ...dance]).result, null);
  assert.equal(replay(chess, [...dance, ...dance, dance[0]]).result, 2);
});
test('draughts: who can take has to, and goes on taking', () => {
  assert.equal(draughts.moves(draughts.start).length, 7);
  const s = (put: Record<number, number>, turn: Side = 0): Draughts => ({ board: Array.from({ length: 64 }, (_, i) => put[i] ?? 0), turn, must: -1, quiet: 0, last: -1 });
  const two = s({ 44: 1, 35: -1, 19: -1, 63: 1, 1: -1 });
  assert.deepEqual(draughts.moves(two), [44 * 64 + 26]);
  const mid = draughts.play(two, 44 * 64 + 26);
  assert.deepEqual([mid.turn, draughts.moves(mid)], [0, [26 * 64 + 12]]);
  assert.equal(draughts.play(mid, 26 * 64 + 12).turn, 1);
  const crown = draughts.play(s({ 17: 1, 10: -1, 12: -1, 40: -1 }), 17 * 64 + 3);
  assert.deepEqual([crown.board[3], crown.turn], [2, 1]);
  assert.equal(draughts.winner(s({ 44: 1 }, 1)), 0);
  // As many ways to begin as is known.
  const count = (x: Draughts, left: number): number => (left ? draughts.moves(x).reduce((n, m) => { const next = draughts.play(x, m); return n + count(next, next.turn === x.turn ? left : left - 1); }, 0) : 1);
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => count(draughts.start, n)), [7, 49, 302, 1469, 7361]);
});
test('four in a row, up, along and across', () => {
  assert.equal(replay(four, [0, 1, 0, 1, 0, 1, 0]).result, 0);
  assert.equal(replay(four, [0, 0, 1, 1, 2, 2, 3]).result, 0);
  assert.equal(replay(four, [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]).result, 0);
  assert.equal(replay(four, [0, 0, 0, 0, 0, 0, 0]).count, 6);
});
test('reversi turns over, and who can do nothing is passed over', () => {
  const count = (s: typeof reversi.start, left: number): number => (left ? reversi.moves(s).reduce((n, m) => n + count(reversi.play(s, m), left - 1), 0) : 1);
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => count(reversi.start, n)), [4, 12, 56, 244, 1396]);
  const b = Array<number>(64).fill(-1); b[1] = 1; b[0] = 0; b[8] = 1; b[24] = 1; b[25] = 1;
  const next = reversi.play({ board: b, turn: 0, last: -1, passed: false }, 2);
  assert.deepEqual([next.board[1], next.turn, next.passed], [0, 0, true]);
});
test('dots and boxes: a box is one more go', () => {
  const s = [0, 5, 30].reduce(dots.play, dots.start);
  const box = dots.play(s, 31);
  assert.deepEqual([s.turn, box.turn, box.boxes[0]], [1, 1, 1]);
  assert.equal(dots.moves(dots.start).length, lineCount);
});
test('ships never touch, and the phone finds them without knowing where they are', () => {
  for (let seed = 0; seed < 200; seed++) assert.equal(fleet(seed).filter(Boolean).length, 14);
  const shotsFor = (level: Level) => {
    let sum = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const chance = seeded(seed);
      let s = sea.play(sea.play(sea.start, seed), seed + 500);
      let shots = 0;
      while (sunk(s, 0).some((x) => !x)) { s = { ...s, turn: 0 }; const to = aim(s, level, chance); assert.ok(sea.fits!(s, to)); s = sea.play(s, to); shots++; }
      sum += shots;
    }
    return sum / 30;
  };
  const [easy, middle, hard] = [shotsFor('gentle'), shotsFor('medium'), shotsFor('tricky')];
  assert.ok(easy > middle && middle > hard && hard < 34, `${easy} ${middle} ${hard}`);
  assert.equal(ships.length, 5);
});

const depths = { four: 5, reversi: 3, draughts: 4, dots: 2 };
test('a whole game always ends, and the harder phone wins more', () => {
  const game = <S>(rules: Rules<S>, depth: number, seed: number, strong: Side) => {
    const chance = seeded(seed);
    const list: number[] = [];
    let s = rules.start;
    for (;;) {
      const played = replay(rules, list);
      if (played.result !== null) return played.result === 2 ? 0 : played.result === strong ? 1 : -1;
      assert.ok(list.length < 400);
      s = played.state;
      list.push(think(rules, s, { level: rules.turn(s) === strong ? 'tricky' : 'gentle', depth, chance }));
    }
  };
  const lead = <S>(rules: Rules<S>, depth: number) => [1, 2, 3, 4].reduce((n, seed) => n + game(rules, depth, seed, (seed % 2) as Side), 0);
  const leads = [lead(four, depths.four), lead(reversi, depths.reversi), lead(draughts, depths.draughts), lead(dots, depths.dots)];
  assert.ok(leads.every((l) => l >= 2), leads.join());
});
test('the phone sees a mate and stops when its time is up', () => {
  const s = at('6k1/5ppp/8/8/8/8/8/K3R3');
  assert.equal(think(chess, s, { level: 'tricky', depth: 3, chance: seeded(1) }), 60 * 64 + 4);
  let clock = 0;
  assert.ok(chess.moves(chess.start).includes(think(chess, chess.start, { level: 'tricky', depth: 30, until: 50, now: () => clock++ })));
});
