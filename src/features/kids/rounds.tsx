import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Burst } from '@/components/motion';
import { Cell } from '@/components/organic';
import { success } from '@/lib/haptics';
import { rounds } from './coins';
import { Pic } from './glyph';
import { faint, Pill, Pills } from './honeycomb';
import { useKid } from './kid';
import { Word } from './letters';
import { useSay } from './sound';
import { w } from './words';

export type Log = (activity: 'coins' | 'colouring' | 'video' | 'learn', detail: string, score?: number, total?: number) => void;
export interface GameProps { onDone: (score: number) => void; onAgain: () => void; onStop: () => void }
export const yes = w('Yes!', '¡Sí!');
export const wellDone = w('Well done!', '¡Muy bien!');

export const Middle = ({ children, gap = 20 }: { children: ReactNode; gap?: number }) => <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap }}>{children}</View>;

const fresh = { round: 1, score: 0, slipped: false, right: false, finished: false };
/** Counts the rounds. Only what was right the first time scores, but everyone finishes and nobody loses. */
export function useRounds(onDone: (score: number) => void) {
  const [state, setState] = useState(fresh);
  return {
    ...state,
    again: () => setState(fresh),
    slip: () => setState((s) => ({ ...s, slipped: true })),
    win: () => { success(); setState((s) => ({ ...s, right: true, score: s.score + (s.slipped ? 0 : 1) })); },
    next: () => {
      if (state.round < rounds) return setState((s) => ({ ...s, round: s.round + 1, slipped: false, right: false }));
      onDone(state.score);
      setState((s) => ({ ...s, finished: true }));
    },
  };
}
/** Waits a moment so the child can enjoy a right answer, then goes on. */
export function useThen(on: boolean, go: () => void) {
  const next = useEffectEvent(go);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => next(), 1700);
    return () => clearTimeout(timer);
  }, [on]);
}

export function Dots({ round }: { round: number }) {
  const { colours } = useKid();
  return (
    <View accessible accessibilityLabel={`Round ${round} of ${rounds}`} style={{ flexDirection: 'row', gap: 10 }}>
      {Array.from({ length: rounds }, (_, i) => <View key={i} style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: i < round ? colours.c[0] : faint(colours.ink, 0.18) }} />)}
    </View>
  );
}

/** A quiet sign that something is done. */
export function Tick({ size = 150 }: { size?: number }) {
  const { colours } = useKid();
  return (
    <View><Burst count={1} colors={[...colours.c]} /><Animated.View entering={FadeIn.duration(500)}><Cell width={size} fill={colours.yes} line={colours.c[0]} shadow={colours.c[0]}><Pic name="check" size={size * 0.5} color={colours.c[0]} /></Cell></Animated.View></View>
  );
}
export function Finished({ onAgain, onStop }: Omit<GameProps, 'onDone'>) {
  const { say } = useSay();
  const cheer = useEffectEvent(() => { success(); say(wellDone); });
  useEffect(() => cheer(), []);
  return (
    <Middle>
      <Tick />
      <Word words={wellDone} size={32} align="center" header />
      <Pills><Pill words={w('Again', 'Otra vez')} glyph="again" onPress={onAgain} /><Pill words={w('Something else', 'Otra cosa')} colour={2} onPress={onStop} /></Pills>
    </Middle>
  );
}
