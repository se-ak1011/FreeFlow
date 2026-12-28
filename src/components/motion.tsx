import { useIsFocused } from 'expo-router';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Accent } from '@/theme';

// Everything here follows the phone's "reduce motion" setting: Reanimated does so by default.

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A pressable that gives way under the finger. */
export function Press({ style, onPressIn, onPressOut, ...rest }: Omit<PressableProps, 'style'> & { ref?: ComponentProps<typeof AnimatedPressable>['ref']; style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable {...rest} style={[style, animated]}
      onPressIn={(e) => { scale.set(withSpring(0.95, { duration: 200 })); onPressIn?.(e); }}
      onPressOut={(e) => { scale.set(withSpring(1, { duration: 400, dampingRatio: 0.5 })); onPressOut?.(e); }} />
  );
}

/** List item that fades in and out, while its neighbours slide into place. */
export const Moving = ({ children }: { children: ReactNode }) => (
  <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} layout={LinearTransition.duration(250)}>{children}</Animated.View>
);

const angles = Array.from({ length: 8 }, (_, i) => (i / 8) * 2 * Math.PI);

/** Dots that fly out from the middle of the parent each time `count` goes up. */
export function Burst({ count, colors }: { count: number; colors: string[] }) {
  const progress = useSharedValue(1);
  useEffect(() => {
    if (!count) return;
    progress.set(0);
    progress.set(withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) }));
  }, [count, progress]);
  if (!count) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.center, { pointerEvents: 'none' }]}>
      {angles.map((angle, i) => <Dot key={angle} angle={angle} color={colors[i % colors.length]} progress={progress} />)}
    </View>
  );
}

function Dot({ angle, color, progress }: { angle: number; color: string; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateX: Math.cos(angle) * (12 + 16 * progress.value) },
      { translateY: Math.sin(angle) * (12 + 16 * progress.value) },
    ],
  }));
  return <Animated.View style={[styles.burstDot, { backgroundColor: color }, style]} />;
}

const waveHeight = 22;
/** One wave per screen width, two widths long, so that sliding it by one width loops without a seam. */
function wavePath(width: number, amplitude: number) {
  const mid = waveHeight / 2;
  const half = width / 2;
  let path = `M0 0 V${mid}`;
  for (let i = 0; i < 4; i++) path += ` q${half / 2} ${i % 2 ? -amplitude : amplitude} ${half} 0`;
  return `${path} V0 Z`;
}

function Wave({ color, amplitude, seconds, reverse, still }: { color: string; amplitude: number; seconds: number; reverse?: boolean; still?: boolean }) {
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const shift = useSharedValue(0);
  useEffect(() => {
    if (!focused || still) return;
    shift.set(0);
    shift.set(withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }), -1));
    return () => cancelAnimation(shift);
  }, [focused, seconds, shift, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -width * (reverse ? 1 - shift.value : shift.value) }] }));
  return (
    <Animated.View style={[styles.wave, { width: width * 2 }, style]}>
      <Svg width={width * 2} height={waveHeight}><Path d={wavePath(width, amplitude)} fill={color} /></Svg>
    </Animated.View>
  );
}

/** The flowing lower edge of a coloured header. */
export const Waves = ({ accent, still }: { accent: Accent; still?: boolean }) => (
  <View style={styles.waves} aria-hidden>
    <Wave color={`${accent.wave}66`} amplitude={20} seconds={11} reverse still={still} />
    <Wave color={accent.wash} amplitude={14} seconds={16} still={still} />
  </View>
);

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  burstDot: { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
  waves: { height: waveHeight, overflow: 'hidden', pointerEvents: 'none', marginTop: -1 },
  wave: { position: 'absolute', top: 0, left: 0 },
});
