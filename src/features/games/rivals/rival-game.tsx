import { useIsFocused } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator } from 'react-native';
import { Button, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { confirm } from '@/lib/dialogs';
import { success } from '@/lib/haptics';
import type { Level } from '../chance';
import { Tool, Tools, useBoard, useNew } from '../parts';
import { useSaved } from '../saved';
import { useMatches } from './api';
import { boards, type BoardProps } from './boards';
import { plays, type RivalName } from './plays';
import { other, replay, type Result, type Rules, type Side } from './rules';
import { aim, type Sea } from './sea';
import { AgainstWhom, newRound, Over, Score, useBusy, useNames, type Kept, type Round, type Wins } from './table';
import { think } from './think';

/** Everything the boards don't know about: whose turn it is, who is ahead, and where the game is kept. */
export function RivalGame({ game, together }: { game: RivalName; /** Straight to the one on two phones, where someone waits. */ together: boolean }) {
  const accent = useAccent();
  const here = useIsFocused();
  const { partner } = useCouple();
  const play = plays[game];
  const rules = play.rules as Rules<unknown>;
  const [kept, change] = useSaved<Kept>(`rival.${game}`, () => ({ against: 'phone', level: 'gentle', phone: newRound(), here: newRound() }));
  const found = Boolean(kept);
  useEffect(() => { if (found && together) change((k) => ({ ...k, against: 'there' })); }, [found, together, change]);
  const matches = useMatches();
  const [busy, once] = useBusy();
  const against = kept ? (kept.against === 'there' && !partner) || (kept.against === 'here' && play.secret) ? 'phone' : kept.against : 'phone';
  const names = useNames(against);
  const size = useBoard(1, 400);
  const online = against === 'there';
  const match = online ? matches.latest(game) : undefined;
  const round: Round | null = !kept ? null : online ? (match ? { moves: match.moves, me: matches.sideOf(match), wins: matches.score(game) } : null) : kept[against === 'here' ? 'here' : 'phone'];
  const moves = round?.moves;
  const played = useMemo(() => replay(rules, moves ?? []), [rules, moves]);
  // Someone can also have given up.
  const result = match?.winner ?? played.result;
  const { state } = played;
  const turn = rules.turn(state);
  const me = round?.me ?? 0;
  const level = kept?.level ?? 'gentle';
  const over = result !== null;

  const put = (key: 'phone' | 'here', move: number, from: number) => change((k) => {
    const old = k[key];
    if (old.moves.length !== from) return k;
    const next = [...old.moves, move];
    const won = replay(rules, next).result;
    const wins = [...old.wins] as Wins;
    if (won !== null) wins[won === 2 ? 2 : won === old.me ? 0 : 1]++;
    return { ...k, [key]: { ...old, moves: next, wins } };
  });
  const phoneOn = against === 'phone' && Boolean(kept) && !over && turn !== me && here;
  const count = moves?.length ?? 0;
  useEffect(() => {
    if (!phoneOn) return;
    // Not at once, so that one can see what it does.
    const soon = setTimeout(() => {
      const move = game === 'sea' ? ((state as Sea).fleets[turn] ? aim(state as Sea, level) : Math.floor(Math.random() * 2 ** 30)) : think(rules, state, { level, depth: play.depth, until: Date.now() + 700 });
      put('phone', move, count);
    }, 480);
    return () => clearTimeout(soon);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- One move for every time it is on turn.
  }, [phoneOn, count, level]);
  const mineToWin = over && result === me;
  useEffect(() => { if (mineToWin && here) success(); }, [mineToWin, here]);

  // Whoever was second begins the next one.
  const fresh = (key: 'phone' | 'here', next?: Level) => change((k) => ({ ...k, level: next ?? k.level, [key]: { ...k[key], moves: [], me: k[key].moves.length ? other(k[key].me) : k[key].me } }));
  const asking = useNew(against === 'phone' ? level : null, (next) => fresh(against === 'here' ? 'here' : 'phone', against === 'phone' ? next : undefined));
  if (!kept) return <ActivityIndicator color={accent.strong} accessibilityLabel="Loading" />;

  const move = (m: number) => {
    if (!online) { put(against === 'here' ? 'here' : 'phone', m, count); return; }
    if (!match || busy) return;
    const next = [...match.moves, m];
    once(() => matches.move(match, next, replay(rules, next).result));
  };
  /** Back to before my last move. */
  const back = () => change((k) => {
    let n = k.phone.moves.length - 1;
    while (n > 0 && rules.turn(replay(rules, k.phone.moves.slice(0, n)).state) !== k.phone.me) n--;
    return { ...k, phone: { ...k.phone, moves: k.phone.moves.slice(0, Math.max(0, n)) } };
  });
  const top = <AgainstWhom value={against} onChange={(next) => change((k) => ({ ...k, against: next }))} here={!play.secret} there />;
  if (!round) {
    return <>
      {top}
      {matches.query.isLoading ? <ActivityIndicator color={accent.strong} accessibilityLabel="Loading" /> : matches.query.isError ? <><T>This one needs the internet, and it isn’t there right now.</T><Button kind="soft" label="Try again" onPress={() => void matches.query.refetch()} /></> : <>
        <T>{`Each of you on your own phone, a move whenever it suits you. ${names.theirs} sees it on their Home.`}</T>
        <Button label={`Start with ${names.theirs}`} busy={busy} onPress={() => once(() => matches.start(game, 0))} />
      </>}
      <T kind="small" style={{ textAlign: 'center' }}>{play.how}</T>
    </>;
  }
  const can = !over && here && (against === 'here' || turn === me) && !(online && busy);
  const called: [string, string] = me ? [names.theirs, names.mine] : [names.mine, names.theirs];
  const says = (result_: Result) => (result_ === 2 ? 'Nobody won. Well matched.' : result_ === me && against !== 'here' ? 'You won!' : against === 'phone' ? 'The phone won this one.' : `${called[result_]} won${against === 'here' ? '!' : ' this one.'}`);
  /** Its board says itself what to do. */
  const placing = game === 'sea' && can && !(state as Sea).fleets[me];
  const note = play.note ? (play.note as (s: unknown) => string | null)(state) : null;
  const points = play.points as ((s: unknown, side: Side) => number) | undefined;
  const Board = boards[game] as (props: BoardProps<unknown>) => React.ReactNode;
  return <>
    {top}
    <Score names={names} points={points && [points(state, me), points(state, other(me))]} wins={round.wins} turn={over ? null : turn === me ? 0 : 1} />
    <Board key={`${against}${match?.id ?? round.wins.join()}`} state={state} me={against === 'here' ? 0 : me} can={can} over={over} onMove={move} size={size} names={called} />
    {over ? <Over title={says(result)} busy={busy} onAgain={() => (online ? once(() => matches.start(game, match && match.first !== partner?.id ? 1 : 0)) : fresh(against === 'here' ? 'here' : 'phone'))} /> : placing ? null : (
      <T testID="turn" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{[note, against === 'here' ? `${called[turn]}’s turn.` : turn === me ? 'Your turn.' : against === 'phone' ? 'The phone is thinking.' : `${names.theirs}’s turn. No need to wait here.`].filter(Boolean).join(' ')}</T>
    )}
    {over ? null : online ? (
      <Tools><Tool icon="flag" label="Give up" disabled={busy || count === 0} onPress={() => confirm('Give up this one?', `${names.theirs} wins it then.`, 'Give up', () => match && once(() => matches.move(match, match.moves, other(me))))} /></Tools>
    ) : (
      <Tools>
        {against === 'phone' && game !== 'sea' ? <Tool icon="corner-up-left" label="Take back" disabled={!can || count < 2} onPress={back} /> : null}
        <Tool icon="plus" label="New" on={asking.asking} onPress={() => (against === 'phone' ? asking.ask() : fresh('here'))} />
      </Tools>
    )}
    {over || online ? null : asking.levels}
    <T kind="small" style={{ textAlign: 'center' }}>{play.how}</T>
  </>;
}
