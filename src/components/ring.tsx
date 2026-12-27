import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { percent } from '@/features/home/shop';
import { Icon, T, useAccent } from './ui';

const Line = Animated.createAnimatedComponent(Circle);

/** A circle that closes as things get done, with how far it is in the middle if there is room. */
export function Ring({ done, total, size = 46, label }: { done: number; total: number; size?: number; /** In words. Without them, whatever is around it says so. */ label?: string }) {
  const accent = useAccent();
  const share = percent(done, total);
  const width = size > 34 ? 5 : 3.5;
  const radius = (size - width) / 2;
  const round = 2 * Math.PI * radius;
  const part = useSharedValue(0);
  useEffect(() => { part.set(withTiming(share / 100, { duration: 600 })); }, [part, share]);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: round * (1 - part.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} testID="ring"
      {...(label ? { accessible: true, accessibilityRole: 'progressbar' as const, accessibilityLabel: `${label}, ${share}%` } : { 'aria-hidden': true })}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={accent.strong} strokeOpacity={0.22} strokeWidth={width} />
        {share ? <Line cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={accent.strong} strokeWidth={width} strokeLinecap="round" strokeDasharray={`${round} ${round}`} animatedProps={drawn} /> : null}
      </Svg>
      {share === 100 ? <Icon name="check" size={size * 0.45} color={accent.strong} /> : size > 34 ? <T kind="small" size={size * 0.27} strong color={accent.strong} aria-hidden>{`${share}%`}</T> : null}
    </View>
  );
}
