import { Image } from 'expo-image';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { foodPictures } from './pictures';
import scene from './scene.json';

const sizes = scene.food as unknown as Record<string, [number, number]>;

/** Food as it looks. The colour goes out of it from the top as it is used, and what has run out is pale and grey. */
export function RealFood({ picture, level, size }: { picture: string; level: number; size: number }) {
  const name = foodPictures[picture] ? picture : 'box';
  const [full, empty] = foodPictures[name];
  const [top, bottom] = sizes[name];
  // From the shelf up to its own top, and never so little that it looks like nothing.
  const share = level <= 0 ? 0 : level >= 100 ? 1 : 1 - bottom + (bottom - top) * Math.max(0.14, level / 100);
  const filled = useAnimatedStyle(() => ({ height: withTiming(size * share, { duration: 700 }) }));
  const out = useAnimatedStyle(() => ({ opacity: withTiming(level <= 0 ? 0.42 : 0.9, { duration: 700 }) }));
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ width: size, height: size }}>
      <Animated.View style={[{ position: 'absolute' }, out]}><Image source={empty} style={{ width: size, height: size }} /></Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, bottom: 0, width: size, overflow: 'hidden' }, filled]}>
        <Image source={full} style={{ position: 'absolute', left: 0, bottom: 0, width: size, height: size }} />
      </Animated.View>
    </View>
  );
}
