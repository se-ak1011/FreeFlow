import { Text, View, type ViewStyle } from 'react-native';
import { useEffect } from 'react';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, ZoomIn } from 'react-native-reanimated';
import type { Dot } from '@/features/news/api';
import { glow, urgencies, type Urgency } from '@/theme';
import { rounded } from './organic';
import { Icon, T, useAccent, useLook } from './ui';

export const useUrgency = () => {
  const { mode } = useLook();
  return (value: Urgency) => { const u = urgencies.find((o) => o.value === value)!; return { ...u, ...u[mode] }; };
};

/** How much something matters, in a colour, a sign and words. */
export function UrgencyTag({ value }: { value: Urgency }) {
  const { label, icon, strong, soft } = useUrgency()(value);
  return (
    <View accessible accessibilityLabel={`Tag: ${label}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: soft, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 4 }}>
      <Icon name={icon} size={13} color={strong} /><T kind="small" size={12.5} strong color={strong}>{label}</T>
    </View>
  );
}

/** How urgent a task is by now. The words are for whoever can't tell the colours apart by ear or eye. */
export const urgencyWords: Record<Urgency, string> = { green: 'Can wait', orange: 'Soon', red: 'Urgent' };
export function UrgencyDot({ value, size = 11 }: { value: Urgency; size?: number }) {
  const { fill } = useUrgency()(value);
  return <View accessible accessibilityLabel={urgencyWords[value]} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: fill }} />;
}

/** The light around a card with something urgent on it, for the card itself. `Halo` goes inside it, last. */
export const useHalo = () => ({ boxShadow: glow[useLook().mode].halo });
/** Slowly breathes, so that even half asleep you see where to go. It stands still for who has motion switched off. */
export function useBreath() {
  const light = useSharedValue(1);
  const { calm } = useLook();
  useEffect(() => {
    if (calm) { light.set(0.8); return; }
    light.set(withRepeat(withTiming(0.4, { duration: 1700 }), -1, true));
    return () => cancelAnimation(light);
  }, [light, calm]);
  return useAnimatedStyle(() => ({ opacity: light.value }));
}
export function Halo({ corner }: { corner: number }) {
  const { line } = glow[useLook().mode];
  const style = useBreath();
  return <Animated.View testID="halo" aria-hidden style={[{ position: 'absolute', inset: 0, ...rounded(corner), borderWidth: 2.5, borderColor: line, pointerEvents: 'none' }, style]} />;
}

/** Something you haven't seen yet. */
export function NewDot() {
  const accent = useAccent();
  return <View accessible accessibilityLabel="New" style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: accent.strong }} />;
}

/** A number in the colour of what matters most: red for urgent only. */
export function Marker({ dot, style }: { dot?: Dot; style?: ViewStyle }) {
  const { colors, accents } = useLook();
  if (!dot) return null;
  const fill = { new: accents.home.fill, orange: '#F0913A', red: '#CF2A27' }[dot.level];
  const text = dot.level === 'orange' ? '#1B0D05' : dot.level === 'new' ? accents.home.on : '#FFFFFF';
  return (
    <Animated.View entering={ZoomIn.duration(250)} aria-hidden style={[{ position: 'absolute', minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: fill, borderWidth: 1.5, borderColor: colors.surface }, style]}>
      <Text allowFontScaling={false} style={{ color: text, fontSize: 10, lineHeight: 13, fontWeight: '700' }}>{dot.count > 9 ? '9+' : dot.count}</Text>
    </Animated.View>
  );
}
