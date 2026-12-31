import { useCouple } from '@/features/account/session';
import { announce } from '@/lib/live';
import { refresh, show, useLive } from '@/lib/data';
import { run, supabase } from '@/lib/supabase';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { plays, type RivalName } from './plays';
import { replay, type Result, type Rules, type Side } from './rules';

export interface Match { id: string; game: string; first: string; second: string; moves: number[]; winner: Result | null; created_at: string }
interface Loaded { recent: Match[]; ended: Pick<Match, 'game' | 'first' | 'second' | 'winner'>[] }
const key = ['matches'];

/** The games the two of you play, each on your own phone. */
export function useMatches() {
  const { me, partner, relationshipId } = useCouple();
  const query = useLive(key, async (): Promise<Loaded> => {
    const [recent, ended] = await Promise.all([
      run(supabase.from('matches').select('id, game, first, second, moves, winner, created_at').order('created_at', { ascending: false }).limit(40).returns<Match[]>()),
      run(supabase.from('matches').select('game, first, second, winner').not('winner', 'is', null).limit(1000).returns<Loaded['ended']>()),
    ]);
    return { recent, ended };
  }, 30_000, Boolean(partner));
  const ours = (m: { first: string; second: string }) => m.first === partner?.id || m.second === partner?.id;
  const sideOf = (m: { first: string }): Side => (m.first === me.id ? 0 : 1);
  const recent = (query.data?.recent ?? []).filter(ours);
  return {
    query, sideOf,
    /** The one that is going on, or else the last one. */
    latest: (game: RivalName) => recent.find((m) => m.game === game),
    /** Won by me, by the other, and by nobody. */
    score: (game: RivalName) => (query.data?.ended ?? []).filter((m) => m.game === game && ours(m)).reduce<[number, number, number]>((n, m) => { n[m.winner === 2 ? 2 : m.winner === sideOf(m) ? 0 : 1]++; return n; }, [0, 0, 0]),
    /** Games where the other one waits for me. */
    waiting: recent.filter((m) => m.winner === null && m.game in plays && turnOf(m) === sideOf(m)).map((m) => m.game as RivalName),
    start: async (game: RivalName, first: Side) => {
      if (!partner) return;
      const { error } = await supabase.from('matches').insert({ relationship_id: relationshipId, game, first: first ? partner.id : me.id, second: first ? me.id : partner.id });
      // The other one was just quicker: then it is that one.
      if (error && error.code !== '23505') notify(errorMessage(error));
      else announce();
      await refresh();
    },
    move: async (match: Match, moves: number[], winner: Result | null) => {
      show<Loaded>(key, (old) => ({ ...old, recent: old.recent.map((m) => (m.id === match.id ? { ...m, moves, winner } : m)) }));
      const { error } = await supabase.from('matches').update({ moves, winner }).eq('id', match.id).eq('count', match.moves.length);
      if (error) notify(errorMessage(error));
      else announce();
      void refresh();
    },
  };
}
const turnOf = (m: Match) => { const rules = plays[m.game as RivalName].rules as Rules<unknown>; return rules.turn(replay(rules, m.moves).state); };
