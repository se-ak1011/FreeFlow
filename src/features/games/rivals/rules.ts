/** Two sides: 0 begins. */
export type Side = 0 | 1;
/** Who won, or 2 if nobody did. */
export type Result = Side | 2;
export const other = (side: Side): Side => (side ? 0 : 1);

/** A game for two in which every move is a number, so that a whole game is a short list, on this phone or on both. */
export interface Rules<S> {
  start: S;
  turn: (s: S) => Side;
  /** Everything that can be done now. Nothing means that it is over. */
  moves: (s: S) => number[];
  play: (s: S, move: number) => S;
  /** Once there are no moves. */
  winner: (s: S) => Result;
  /** How it looks for 0, in small steps. */
  worth: (s: S) => number;
  /** Moves that change a lot, which are looked at a little further. */
  noisy?: (s: S, move: number) => boolean;
  /** If moves can't all be listed. */
  fits?: (s: S, move: number) => boolean;
  /** Two that are the same look the same: at the third time nobody wins. */
  looks?: (s: S) => string;
}

export interface Played<S> { state: S; result: Result | null; /** How many of the moves count. */ count: number }

/** The game after these moves. It stops at one that isn't allowed, which only a broken list has. */
export function replay<S>(rules: Rules<S>, moves: readonly number[]): Played<S> {
  let state = rules.start;
  let count = 0;
  const seen = new Map<string, number>();
  for (const move of moves) {
    if (rules.fits ? !rules.fits(state, move) : !rules.moves(state).includes(move)) break;
    state = rules.play(state, move);
    count++;
    if (rules.looks) {
      const look = rules.looks(state);
      const times = (seen.get(look) ?? 0) + 1;
      seen.set(look, times);
      if (times === 3 && rules.moves(state).length) return { state, result: 2, count };
    }
  }
  return { state, result: rules.moves(state).length ? null : rules.winner(state), count };
}
