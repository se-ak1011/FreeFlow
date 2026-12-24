import { Pressable, View, type GestureResponderEvent } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useColors } from './look';
import type { Slice } from './pie';
import { arch, areaRadius, shares, wedge } from './shapes';
import { T, useAccent } from './ui';

const size = 200;
const middle = size / 2;
const band = 16;
const step = band + 5;

interface RoundChart<K extends string> {
  slices: Slice<K>[];
  selected: K | null;
  onSelect: (key: K | null) => void;
  /** The whole chart in words, for screen readers. */
  label: string;
}

/** Where a tap landed, seen from the middle of the circle. */
function tapped({ nativeEvent }: GestureResponderEvent) {
  // Browsers report clicks with offsetX and offsetY instead.
  const { offsetX, offsetY } = nativeEvent as unknown as { offsetX: number; offsetY: number };
  const x = (nativeEvent.locationX ?? offsetX) - middle;
  const y = (nativeEvent.locationY ?? offsetY) - middle;
  return { distance: Math.hypot(x, y), turn: (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1 };
}

/** A whole pie, or petals: equal angles that reach further out the more there is. */
export function Wheel<K extends string>({ petals, slices, selected, onSelect, label }: RoundChart<K> & { petals?: boolean }) {
  const colors = useColors();
  const { page } = useAccent();
  const max = Math.max(...slices.map((s) => s.value));
  const ends = shares(slices.map((s) => (petals ? 1 : s.value)));
  const press = (event: GestureResponderEvent) => {
    const { turn, distance } = tapped(event);
    const hit = distance > middle ? undefined : slices[ends.findIndex((end) => turn <= end)]?.key;
    onSelect(hit === undefined || hit === selected ? null : hit);
  };
  return (
    <Animated.View entering={ZoomIn.duration(450)} style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={size} height={size} style={{ pointerEvents: 'none' }}>
        <Circle cx={middle} cy={middle} r={middle - 2} fill={page} />
        {slices.map((s, i) => s.value ? (
          <Path key={s.key} d={wedge(middle, petals ? Math.max(20, areaRadius(s.value, max, middle - 2)) : middle - 2, i ? ends[i - 1] : 0, ends[i])}
            fill={selected && selected !== s.key ? s.faded : s.color} stroke={colors.surface} strokeWidth={slices.filter((o) => o.value).length > 1 ? 2.5 : 0} strokeLinejoin="round" />
        ) : null)}
      </Svg>
      <Pressable testID="wheel" accessible={false} tabIndex={-1} onPress={press} style={{ position: 'absolute', inset: 0 }} />
    </Animated.View>
  );
}

/** One band for each part, longer the more there is. */
export function Rainbow<K extends string>({ slices, selected, onSelect, label, value, caption }: RoundChart<K> & { value: string; caption: string }) {
  const { page } = useAccent();
  const max = Math.max(1, ...slices.map((s) => s.value));
  const outer = middle - band / 2 - 1;
  const press = (event: GestureResponderEvent) => {
    const hit = slices[Math.round((outer - tapped(event).distance) / step)]?.key;
    onSelect(hit === undefined || hit === selected ? null : hit);
  };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, alignItems: 'center' }}>
      <Animated.View entering={ZoomIn.duration(450)}>
        <Svg width={size} height={middle + band / 2} style={{ pointerEvents: 'none' }}>
          {slices.map((s, i) => (
            <Path key={s.key} d={arch(middle, outer - i * step, 1)} stroke={page} strokeWidth={band} strokeLinecap="round" fill="none" />
          ))}
          {slices.map((s, i) => s.value ? (
            <Path key={s.key} d={arch(middle, outer - i * step, s.value / max)} stroke={selected && selected !== s.key ? s.faded : s.color} strokeWidth={band} strokeLinecap="round" fill="none" />
          ) : null)}
        </Svg>
        <Pressable testID="rainbow" accessible={false} tabIndex={-1} onPress={press} style={{ position: 'absolute', inset: 0 }} />
      </Animated.View>
      <T kind="small" style={{ textAlign: 'center' }}><T kind="label">{value}</T> {caption}</T>
    </View>
  );
}
