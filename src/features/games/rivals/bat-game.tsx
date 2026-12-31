import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, View, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Button, T, useAccent, useLook } from '@/components/ui';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { levels, type Level } from '../chance';
import { Chips } from '@/components/forms';
import { useBoard } from '../parts';
import { useSaved } from '../saved';
import { ball, batWide, deep, edge, goal, kept as within, newTable, onward, swift } from './bat';
import { useSides } from './boards';
import { AgainstWhom, newRound, Score, useNames, type Kept, type Wins } from './table';

export function BatGame() {
  const accent = useAccent();
  const { colors } = useLook();
  const sides = useSides();
  const here = useIsFocused();
  const [kept, change] = useSaved<Kept>('rival.bat', () => ({ against: 'phone', level: 'gentle', phone: newRound(), here: newRound() }));
  const [playing, setPlaying] = useState(false);
  const [points, setPoints] = useState<[number, number]>([0, 0]);
  const width = useBoard(1, 330);
  const height = width * deep;
  const two = kept?.against === 'here';
  const names = useNames(two ? 'here' : 'phone');
  const over = points[0] >= goal || points[1] >= goal;
  const going = playing && here && !over;
  const table = useSharedValue(newTable());
  /** Where the fingers are. The picture takes it from there, so that a finger never sets the ball back. */
  const held = useSharedValue<[number, number]>([0.5, 0.5]);
  /** What the last picture showed, so that the rest of the app only hears about what counts. */
  const heard = useSharedValue({ points: 0, hits: 0 });
  const speed = two ? 0 : swift[kept?.level ?? 'gentle'];
  const scored = useCallback((a: number, b: number) => {
    setPoints([a, b]);
    if (a < goal && b < goal) return;
    success();
    change((k) => { const key = k.against === 'here' ? 'here' : 'phone'; const wins = [...k[key].wins] as Wins; wins[a >= goal ? 0 : 1]++; return { ...k, [key]: { ...k[key], wins } }; });
  }, [change]);
  const frames = useFrameCallback(({ timeSincePreviousFrame }) => {
    // After a hiccup it goes on from where it was, and never jumps over a bat.
    const now = table.get();
    const next = onward({ ...now, bats: [held.get()[0], speed ? now.bats[1] : held.get()[1]] }, Math.min(timeSincePreviousFrame ?? 0, 34) / 1000, speed);
    table.set(next);
    const sum = next.points[0] + next.points[1];
    if (next.hits > heard.get().hits) scheduleOnRN(tick);
    if (sum !== heard.get().points) scheduleOnRN(scored, next.points[0], next.points[1]);
    if (sum !== heard.get().points || next.hits !== heard.get().hits) heard.set({ points: sum, hits: next.hits });
  }, false);
  useEffect(() => { frames.setActive(going); return () => frames.setActive(false); }, [frames, going]);
  // Whoever is called away finds it as it was.
  useEffect(() => { const listener = AppState.addEventListener('change', () => setPlaying(false)); return () => listener.remove(); }, []);
  const ballAt = useAnimatedStyle(() => ({ transform: [{ translateX: (table.get().x - ball) * width }, { translateY: (table.get().y - ball) * width }] }));
  const low = useAnimatedStyle(() => ({ transform: [{ translateX: (table.get().bats[0] - batWide / 2) * width }] }));
  const up = useAnimatedStyle(() => ({ transform: [{ translateX: (table.get().bats[1] - batWide / 2) * width }] }));
  if (!kept) return <ActivityIndicator color={accent.strong} accessibilityLabel="Loading" />;

  const fresh = () => { table.set(newTable()); heard.set({ points: 0, hits: 0 }); held.set([0.5, 0.5]); setPoints([0, 0]); };
  const hold = ({ nativeEvent }: GestureResponderEvent) => {
    if (!going) return;
    const fingers = nativeEvent.touches?.length ? nativeEvent.touches : [nativeEvent];
    const next: [number, number] = [held.get()[0], held.get()[1]];
    for (const f of fingers) next[two && f.locationY < height / 2 ? 1 : 0] = within(f.locationX / width);
    held.set(next);
  };
  const bat = { position: 'absolute' as const, left: 0, width: batWide * width, height: 11, borderRadius: 6 };
  const untouched = points[0] + points[1] === 0;
  return <>
    <AgainstWhom value={two ? 'here' : 'phone'} here there={false} onChange={(against) => { setPlaying(false); fresh(); change((k) => ({ ...k, against })); }} />
    <Score names={names} points={points} wins={kept[two ? 'here' : 'phone'].wins} turn={null} />
    <View testID="field" accessible={going} accessibilityLabel="The field. Slide along it to move your bat." style={{ alignSelf: 'center', width, height, borderRadius: 22, borderWidth: 1.5, borderColor: accent.rim, backgroundColor: colors.surface, overflow: 'hidden', touchAction: 'none', userSelect: 'none' } as object}
      onStartShouldSetResponder={() => going} onMoveShouldSetResponder={() => going} onResponderTerminationRequest={() => false} onResponderGrant={hold} onResponderStart={hold} onResponderMove={hold}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, top: height / 2, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line }} />
      <Animated.View pointerEvents="none" style={[bat, { top: edge * width - 11, backgroundColor: sides[1].fill }, up]} />
      <Animated.View pointerEvents="none" style={[bat, { top: height - edge * width, backgroundColor: sides[0].fill }, low]} />
      <Animated.View testID="ball" pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: 2 * ball * width, height: 2 * ball * width, borderRadius: ball * width, backgroundColor: colors.ink }, ballAt]} />
      {going ? null : (
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: accent.rim, padding: space.l, gap: space.s, alignItems: 'center' }}>
            {over ? <T kind="heading" size={19} accessibilityLiveRegion="polite">{points[0] >= goal ? (two ? `${names.mine} won!` : 'You won!') : two ? `${names.theirs} won!` : 'The phone won this one.'}</T> : null}
            <Button icon="play" label={over ? 'Play again' : untouched ? 'Play' : 'Carry on'} onPress={() => { if (over) fresh(); setPlaying(true); }} />
          </View>
        </View>
      )}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.m, minHeight: 44 }}>
      {going ? <Button small kind="soft" icon="pause" label="Pause" onPress={() => setPlaying(false)} /> : two ? null : <Chips<Level> options={levels} value={kept.level} onChange={(level) => { fresh(); change((k) => ({ ...k, level })); }} />}
    </View>
    <T kind="small" style={{ textAlign: 'center' }}>{two ? `Phone flat between you: ${names.mine} at the bottom, ${names.theirs} at the top. First to seven.` : 'Slide your finger to move the bat. First to seven.'}</T>
  </>;
}
