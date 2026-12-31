import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { Chips } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent, useLook } from '@/components/ui';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { useBoard } from './parts';
import { useSaved } from './saved';
import { newSnake, side, step, swiped, turn, type Snake, type Way } from './snake';

const speeds = [{ value: 340, label: 'Slow' }, { value: 230, label: 'Medium' }, { value: 150, label: 'Quick' }];
type Saved = Snake & { pace: number };

export function SnakeGame() {
  const accent = useAccent();
  const { colors } = useLook();
  const here = useIsFocused();
  const [game, change] = useSaved<Saved>('snake', () => ({ ...newSnake(), pace: 340 }));
  const [playing, setPlaying] = useState(false);
  const board = useBoard(side, 460);
  const cell = board / side;
  const from = useRef<{ x: number; y: number } | null>(null);
  const over = game?.over ?? false, pace = game?.pace ?? 340, long = game?.body.length ?? 0;
  const going = playing && here && !over;
  useEffect(() => {
    if (!going) return;
    const beat = setInterval(() => change((g) => ({ ...g, ...step(g) })), pace);
    return () => clearInterval(beat);
  }, [going, pace, change]);
  // Whoever is called away finds it as it was.
  useEffect(() => { const listener = AppState.addEventListener('change', () => setPlaying(false)); return () => listener.remove(); }, []);
  useEffect(() => { if (going && long > 3) tick(); }, [long, going]);
  useEffect(() => { if (over) success(); }, [over]);
  if (!game) return <ActivityIndicator color={accent.strong} accessibilityLabel="Loading" />;
  const steer = (way: Way) => { if (over) return; change((g) => ({ ...g, ...turn(g, way) })); setPlaying(true); };
  const again = () => { change((g) => ({ ...newSnake(), pace: g.pace })); setPlaying(true); };
  const arrow = (way: Way) => (
    <Press accessibilityRole="button" accessibilityLabel={way} onPressIn={() => steer(way)} onPress={() => steer(way)} style={{ width: 66, height: 54, borderRadius: 18, borderWidth: 1, borderColor: accent.rim, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={`chevron-${way}`} size={26} color={accent.strong} />
    </Press>
  );
  const [head] = game.body;
  return (
    <>
      <View testID="snake" accessible accessibilityLabel={`Snake, ${long} long`} style={{ alignSelf: 'center', width: board, height: board, touchAction: 'none', userSelect: 'none' } as object}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent: { pageX, pageY } }) => { from.current = { x: pageX, y: pageY }; }}
        onResponderMove={({ nativeEvent: { pageX, pageY } }) => {
          const way = from.current && swiped(pageX - from.current.x, pageY - from.current.y);
          // It can go on without lifting the finger.
          if (way) { from.current = { x: pageX, y: pageY }; steer(way); }
        }}>
        <Svg pointerEvents="none" width={board} height={board}>
          <Rect x={0.75} y={0.75} width={board - 1.5} height={board - 1.5} rx={14} fill={colors.surface} stroke={accent.rim} strokeWidth={1.5} />
          {game.food >= 0 ? <Circle cx={(game.food % side + 0.5) * cell} cy={(Math.floor(game.food / side) + 0.5) * cell} r={cell * 0.36} fill={accent.strong} /> : null}
          {game.body.map((at, i) => <Rect key={i} x={(at % side) * cell + 1} y={Math.floor(at / side) * cell + 1} width={cell - 2} height={cell - 2} rx={at === head ? cell * 0.42 : cell * 0.3} fill={accent.fill} fillOpacity={i ? 0.75 : 1} />)}
        </Svg>
        {going ? null : (
          <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: space.s }}>
            <View style={{ backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: accent.rim, padding: space.l, gap: space.s, alignItems: 'center' }}>
              {over ? <T kind="heading" size={19} accessibilityLiveRegion="polite">{`You grew to ${long}.`}</T> : null}
              <Button icon="play" label={over ? 'Again' : long > 3 ? 'Carry on' : 'Play'} onPress={over ? again : () => setPlaying(true)} />
            </View>
          </View>
        )}
      </View>
      <View style={{ alignItems: 'center', gap: 6 }}>
        {arrow('up')}
        <View style={{ flexDirection: 'row', gap: 6 }}>{arrow('left')}{arrow('down')}{arrow('right')}</View>
      </View>
      <T kind="small" style={{ textAlign: 'center' }}>Swipe on the board, or use the arrows. The edges are open.</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.m }}>
        <Chips options={speeds} value={pace} onChange={(next) => change((g) => ({ ...g, pace: next }))} />
        {going ? <Button small kind="soft" icon="pause" label="Pause" onPress={() => setPlaying(false)} /> : null}
      </View>
    </>
  );
}
