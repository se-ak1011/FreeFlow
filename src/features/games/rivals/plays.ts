import { chess, inCheck, type Chess } from './chess';
import { dots, won, type Dots } from './dots';
import { draughts, type Draughts } from './draughts';
import { ask, fish, type Fish } from './fish';
import { four, type Four } from './four';
import { countOf, reversi, type Reversi } from './reversi';
import type { Rules, Side } from './rules';
import { aim, sea, type Sea } from './sea';
import type { Level } from '../chance';

export interface States { chess: Chess; draughts: Draughts; four: Four; reversi: Reversi; sea: Sea; dots: Dots; fish: Fish }
export type RivalName = keyof States;
interface Play<S> { rules: Rules<S>; /** How far the phone looks ahead when it plays its best. */ depth: number; how: string; /** Not possible on one phone, because there is something to hide. */ secret?: boolean; /** What the phone does, if looking ahead doesn't help. */ mind?: (s: S, level: Level) => number; /** This side first has to lay something out. */ opening?: (s: S, side: Side) => boolean; points?: (s: S, side: Side) => number; /** `again`: whoever is on turn has just been. */ note?: (s: S) => string | null }

/** For a shuffle, or for where ships lie. */
export const newSeed = () => Math.floor(Math.random() * 2 ** 30);

/** Every game for two that is a list of moves. */
export const plays: { [K in RivalName]: Play<States[K]> } = {
  chess: { rules: chess, depth: 5, how: 'Tap a piece, then where it goes. A pawn that gets to the other end is a queen.', note: (s) => (chess.moves(s).length && inCheck(s) ? 'Check.' : null) },
  draughts: { rules: draughts, depth: 9, how: 'Whoever can take a piece has to. At the other end a piece is crowned, and can go backwards too.', note: (s) => (s.must >= 0 ? 'And the next one.' : null) },
  four: { rules: four, depth: 9, how: 'Tap a column. Four next to each other win: across, up or slanted.' },
  reversi: { rules: reversi, depth: 6, how: 'Close in a line of the other colour and it turns into yours. The most at the end wins.', points: (s, side) => countOf(s.board, side), note: (s) => (s.passed ? 'No move for the other side, so again.' : null) },
  sea: { rules: sea, depth: 1, how: 'Find the five ships of the other side. Whoever hits goes again. Ships never touch.', secret: true, mind: (s, level) => (s.fleets[s.turn] ? aim(s, level) : newSeed()), opening: (s, side) => !s.fleets[side] },
  dots: { rules: dots, depth: 3, how: 'Draw a line between two dots. Whoever closes a box has it, and goes again.', points: won },
  fish: { rules: fish, depth: 1, how: 'Tap what you want to ask for. If the other one has any, you get them all and go again. If not, you fish. Four of a kind are laid down, and the most of those win.', secret: true, points: (s, side) => s.books[side].length, mind: (s, level) => (s.pond ? ask(s, level) : newSeed()), opening: (s) => !s.pond },
};
