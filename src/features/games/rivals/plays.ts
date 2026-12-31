import { chess, inCheck, type Chess } from './chess';
import { dots, won, type Dots } from './dots';
import { draughts, type Draughts } from './draughts';
import { four, type Four } from './four';
import { countOf, reversi, type Reversi } from './reversi';
import type { Rules, Side } from './rules';
import { sea, type Sea } from './sea';

export interface States { chess: Chess; draughts: Draughts; four: Four; reversi: Reversi; sea: Sea; dots: Dots }
export type RivalName = keyof States;
interface Play<S> { rules: Rules<S>; /** How far the phone looks ahead when it plays its best. */ depth: number; how: string; /** Not possible on one phone. */ secret?: boolean; points?: (s: S, side: Side) => number; /** `again`: whoever is on turn has just been. */ note?: (s: S) => string | null }

/** Every game for two that is a list of moves. */
export const plays: { [K in RivalName]: Play<States[K]> } = {
  chess: { rules: chess, depth: 5, how: 'Tap a piece, then where it goes. A pawn that gets to the other end is a queen.', note: (s) => (chess.moves(s).length && inCheck(s) ? 'Check.' : null) },
  draughts: { rules: draughts, depth: 9, how: 'Whoever can take a piece has to. At the other end a piece is crowned, and can go backwards too.', note: (s) => (s.must >= 0 ? 'And the next one.' : null) },
  four: { rules: four, depth: 9, how: 'Tap a column. Four next to each other win: across, up or slanted.' },
  reversi: { rules: reversi, depth: 6, how: 'Close in a line of the other colour and it turns into yours. The most at the end wins.', points: (s, side) => countOf(s.board, side), note: (s) => (s.passed ? 'No move for the other side, so again.' : null) },
  sea: { rules: sea, depth: 1, how: 'Find the five ships of the other side. Whoever hits goes again. Ships never touch.', secret: true },
  dots: { rules: dots, depth: 3, how: 'Draw a line between two dots. Whoever closes a box has it, and goes again.', points: won },
};
