import { createContext, use, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useColors, useLook } from '@/components/look';
import { foodOf } from './foods';

/** Food with as much of its colour as there is left of it. What has run out is only an outline. */
interface FoodProps { picture: string; level: number; size: number }
/** Another way to show food, for where it isn't a drawing. */
export const RealPictures = createContext<((food: FoodProps) => ReactNode) | null>(null);
export function Food(props: FoodProps) {
  const real = use(RealPictures);
  return real ? real(props) : <Drawn {...props} />;
}

function Drawn({ picture, level, size }: FoodProps) {
  const { mode } = useLook();
  const colors = useColors();
  const { parts, top, from = 46 } = foodOf(picture);
  // From its lower edge up to its own top, and never so little that it looks like nothing.
  const share = level <= 0 ? 0 : level >= 100 ? 1 : (48 - from + (from - top) * Math.max(0.12, level / 100)) / 48;
  const filled = useAnimatedStyle(() => ({ height: withTiming(size * share, { duration: 700 }) }));
  return (
    <View style={{ width: size, height: size }} aria-hidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 48 48" style={{ position: 'absolute' }}>
        {parts.map(([d], i) => <Path key={i} d={d} fill="none" stroke={colors.muted} strokeWidth={1.3} strokeDasharray={level <= 0 ? '3 2' : undefined} opacity={mode === 'dark' ? 0.75 : 0.6} />)}
      </Svg>
      <Animated.View style={[{ position: 'absolute', left: 0, bottom: 0, width: size, overflow: 'hidden' }, filled]}>
        <Svg width={size} height={size} viewBox="0 0 48 48" style={{ position: 'absolute', left: 0, bottom: 0 }}>
          {parts.map(([d, color], i) => <Path key={i} d={d} fill={color} stroke="#1A112955" strokeWidth={0.8} />)}
        </Svg>
      </Animated.View>
    </View>
  );
}
