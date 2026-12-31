import { useState } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import { Segments } from '@/components/forms';
import { Button, Card, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import type { Level } from '../chance';
import { Piece } from './boards';
import type { Side } from './rules';
import { useSides } from './sides';

/** Against the phone, both on this phone, or each on their own. */
export type Against = 'phone' | 'here' | 'there';
export type Wins = [number, number, number];
/** What stays on this phone about a game for two. `me`: which side I am, or on one phone whoever it belongs to. */
export interface Round { moves: number[]; me: Side; wins: Wins }
export interface Kept { against: Against; level: Level; phone: Round; here: Round }
export const newRound = (): Round => ({ moves: [], me: 0, wins: [0, 0, 0] });

export function useNames(against: Against): { mine: string; theirs: string } {
  const { me, partner, partnerName } = useCouple();
  return { mine: against === 'here' ? me.display_name : 'You', theirs: against === 'phone' ? 'Phone' : partner ? partnerName : 'Player two' };
}

export function AgainstWhom({ value, onChange, here, there }: { value: Against; onChange: (value: Against) => void; here: boolean; there: boolean }) {
  const { partner } = useCouple();
  const options = [{ value: 'phone' as Against, label: 'Alone' }, ...(here ? [{ value: 'here' as Against, label: 'Both here' }] : []), ...(there && partner ? [{ value: 'there' as Against, label: `With ${partner.display_name}` }] : [])];
  return options.length > 1 ? <Segments name="Who against" options={options} value={value} onChange={onChange} /> : null;
}

/** Who plays, with how many of them are on the board or how often they won. */
export function Score({ names, points, wins, turn }: { names: { mine: string; theirs: string }; points?: [number, number]; wins: Wins; turn: 0 | 1 | null }) {
  const sides = useSides();
  const one = (i: 0 | 1) => (
    <View style={{ flex: 1, flexDirection: i ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
      <Svg width={22} height={22}><Piece x={11} y={11} r={9} of={sides[i]} mine={!i} dim={turn !== null && turn !== i} /></Svg>
      <T strong={turn === i} numberOfLines={1} style={{ flexShrink: 1 }}>{i ? names.theirs : names.mine}</T>
      {points ? <T strong size={20}>{points[i]}</T> : null}
    </View>
  );
  const played = wins[0] + wins[1] + wins[2] > 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {one(0)}
      {played ? <T kind="small" accessibilityLabel={`Games won: ${names.mine} ${wins[0]}, ${names.theirs} ${wins[1]}${wins[2] ? `, nobody ${wins[2]}` : ''}`}>{`${wins[0]} : ${wins[1]}`}</T> : null}
      {one(1)}
    </View>
  );
}

export function Over({ title, busy, onAgain }: { title: string; busy?: boolean; onAgain: () => void }) {
  return <Card><T kind="heading" accessibilityLiveRegion="polite">{title}</T><Button label="Play again" busy={busy} onPress={onAgain} /></Card>;
}

/** Runs something once at a time. */
export function useBusy(): [boolean, (what: () => Promise<unknown>) => void] {
  const [busy, setBusy] = useState(false);
  return [busy, (what) => { if (busy) return; setBusy(true); void what().finally(() => setBusy(false)); }];
}
