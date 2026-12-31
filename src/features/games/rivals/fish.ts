import { seeded, shuffled, type Chance, type Level } from '../chance.ts';
import type { Rules, Side } from './rules.ts';

/** A card is its rank times 4, plus its suit. */
export const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const called = ['aces', 'twos', 'threes', 'fours', 'fives', 'sixes', 'sevens', 'eights', 'nines', 'tens', 'jacks', 'queens', 'kings'];
export const rankOf = (card: number) => card >> 2;
const dealt = 7;

/** One question, and what came of it. */
export interface Asked { side: Side; rank: number; /** How many cards the other one gave. */ got: number; /** What came out of the pond instead, or -1. Only who fished it should see it. */ fished: number; /** It was just what they had asked for, so they go again. */ lucky: boolean; /** The ranks that were complete after it. */ full: number[] }
export interface Fish {
  /** Not dealt yet without it. The last card is the top one. */
  pond: number[] | null;
  hands: [number[], number[]]; books: [number[], number[]]; turn: Side; log: Asked[];
  /** What everyone could know: the ranks each side has shown that it holds. */
  shown: [number[], number[]];
}

const sorted = (hand: number[]) => [...hand].sort((a, b) => a - b);
/** Lays down what is complete. */
function lay(hand: number[]): [number[], number[]] {
  const full = ranks.flatMap((_, r) => (hand.filter((c) => rankOf(c) === r).length === 4 ? [r] : []));
  return [sorted(hand.filter((c) => !full.includes(rankOf(c)))), full];
}
const pair = <T>(side: Side, own: T, theirs: T): [T, T] => (side ? [theirs, own] : [own, theirs]);
const done = (s: Fish) => s.books[0].length + s.books[1].length === ranks.length;

/** The first move is the number of the shuffle. After that, a move is the rank that someone asks for. */
export const fish: Rules<Fish> = {
  start: { pond: null, hands: [[], []], books: [[], []], turn: 0, log: [], shown: [[], []] },
  turn: (s) => s.turn,
  moves: (s) => (!s.pond ? [0] : done(s) ? [] : [...new Set(s.hands[s.turn].map(rankOf))]),
  fits: (s, move) => Number.isInteger(move) && move >= 0 && (!s.pond || (!done(s) && s.hands[s.turn].some((c) => rankOf(c) === move))),
  play: (s, move) => {
    if (!s.pond) {
      const pack = shuffled(Array.from({ length: 52 }, (_, i) => i), seeded(move));
      const [a, fullA] = lay(pack.slice(0, dealt)), [b, fullB] = lay(pack.slice(dealt, 2 * dealt));
      return { ...s, pond: pack.slice(2 * dealt), hands: [a, b], books: [fullA, fullB] };
    }
    const side = s.turn, rival: Side = side ? 0 : 1;
    const pond = [...s.pond];
    const given = s.hands[rival].filter((c) => rankOf(c) === move);
    let theirs = s.hands[rival].filter((c) => rankOf(c) !== move);
    const mine = [...s.hands[side], ...given];
    const fished = given.length ? undefined : pond.pop();
    if (fished !== undefined) mine.push(fished);
    const lucky = fished !== undefined && rankOf(fished) === move;
    const [left, full] = lay(mine);
    let own = left;
    // Nobody sits there with an empty hand as long as there is something in the pond.
    if (!own.length && pond.length) own = [pond.pop()!];
    if (!theirs.length && pond.length) theirs = [pond.pop()!];
    const holds = (hand: number[], r: number) => hand.some((c) => rankOf(c) === r);
    const shown = pair(side, [...new Set([...s.shown[side], move])].filter((r) => holds(own, r)), s.shown[rival].filter((r) => holds(theirs, r)));
    const again = given.length > 0 || lucky;
    // Without any cards there is nothing to ask for.
    const turn = again ? (own.length ? side : rival) : theirs.length ? rival : side;
    return { pond, hands: pair(side, own, theirs), books: pair(side, [...s.books[side], ...full], s.books[rival]), turn, shown, log: [...s.log.slice(-5), { side, rank: move, got: given.length, fished: fished ?? -1, lucky, full }] };
  },
  winner: (s) => (s.books[0].length > s.books[1].length ? 0 : 1),
  worth: (s) => s.books[0].length - s.books[1].length,
};

/** What the phone asks for. It only goes by its own hand and by what was said out loud. */
export function ask(s: Fish, level: Level, chance: Chance = Math.random): number {
  const own = shuffled(fish.moves(s), chance);
  if (level === 'gentle') return own[0];
  const known = own.filter((r) => s.shown[s.turn ? 0 : 1].includes(r));
  if (known.length && (level === 'tricky' || chance() < 0.5)) return known[0];
  // Not again what was just refused, and rather what it has most of.
  const refused = s.log.flatMap((a) => (a.side === s.turn && !a.got && !a.lucky ? [a.rank] : [])).slice(-2);
  const rest = own.filter((r) => !refused.includes(r));
  const many = (r: number) => s.hands[s.turn].filter((c) => rankOf(c) === r).length;
  return (rest.length ? rest : own).reduce((a, b) => (level === 'tricky' && many(b) > many(a) ? b : a));
}
