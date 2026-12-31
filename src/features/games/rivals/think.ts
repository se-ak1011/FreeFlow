import { shuffled, type Chance, type Level } from '../chance.ts';
import type { Rules, Side } from './rules.ts';

const sure = 1_000_000;
class TooLate extends Error {}

/** What the phone does: it looks a few moves ahead, and at the easier levels less far and not always at its best. */
export function think<S>(rules: Rules<S>, state: S, { level, depth, chance = Math.random, until = Infinity, now = Date.now }: { level: Level; /** The most moves ahead at `tricky`. */ depth: number; chance?: Chance; /** It stops here with the best it has found. */ until?: number; now?: () => number }): number {
  const moves = shuffled(rules.moves(state), chance);
  if (moves.length < 2) return moves[0];
  if (level === 'gentle' && chance() < 0.3) return moves[0];
  let looked = 0;
  /** For whoever is on turn. */
  const look = (s: S, left: number, low: number, high: number): number => {
    if (++looked % 32 === 0 && now() > until) throw new TooLate();
    const side = rules.turn(s);
    let all = rules.moves(s);
    if (!all.length) { const won = rules.winner(s); return won === 2 ? 0 : won === side ? sure + left : -sure - left; }
    let best = -Infinity;
    if (left <= 0) {
      const stay = rules.worth(s) * (side ? -1 : 1);
      if (left < -4 || !rules.noisy) return stay;
      all = all.filter((m) => rules.noisy!(s, m));
      best = stay;
      if (best >= high || !all.length) return best;
    } else if (rules.noisy) all = [...all].sort((a, b) => Number(rules.noisy!(s, b)) - Number(rules.noisy!(s, a)));
    for (const move of all) {
      const got = after(s, side, move, left - 1, Math.max(low, best), high);
      if (got > best) best = got;
      if (best >= high) break;
    }
    return best;
  };
  const after = (s: S, side: Side, move: number, left: number, low: number, high: number) => {
    const next = rules.play(s, move);
    // Sometimes the same one goes on.
    return rules.turn(next) === side ? look(next, left, low, high) : -look(next, left, -high, -low);
  };
  const side = rules.turn(state);
  let order = moves;
  for (let far = 1; far <= (level === 'tricky' ? depth : level === 'medium' ? Math.ceil(depth / 2) : 1); far++) {
    try {
      let low = -Infinity;
      const scored = order.map((move) => { const got = after(state, side, move, far - 1, low, Infinity); if (got > low) low = got; return { move, got }; });
      // Later ones that are only known to be no better stay behind the best.
      order = scored.sort((a, b) => b.got - a.got).map((x) => x.move);
      if (low >= sure) break;
    } catch (error) { if (!(error instanceof TooLate)) throw error; break; }
  }
  return order[0];
}
