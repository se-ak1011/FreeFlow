import { useEffect } from 'react';
import { Pressable, View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';
import { useColors } from './look';
import { T, useAccent } from './ui';

const size = 200;
const thickness = 38;
const r = (size - thickness) / 2;
const around = 2 * Math.PI * r;
const gap = 3 / around;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Part of the ring from the top, clockwise, up to `end` (0 to 1). Moves there from wherever it was. */
function Arc({ end, color }: { end: number; color: string }) {
  const shown = useSharedValue(0);
  useEffect(() => { shown.set(withTiming(end, { duration: 800, easing: Easing.out(Easing.cubic) })); }, [end, shown]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: around * (1 - shown.value) }));
  return (
    <AnimatedCircle animatedProps={animatedProps} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color}
      strokeWidth={thickness} strokeDasharray={`${around} ${around}`} />
  );
}

export interface Slice<K extends string> { key: K; value: number; color: string; faded: string }

/** Ring chart. Tapping a slice selects it, tapping it again (or the middle) clears the selection. */
export function Pie<K extends string>({ slices, selected, onSelect, value, caption, label }: {
  slices: Slice<K>[];
  selected: K | null;
  onSelect: (key: K | null) => void;
  /** Shown in the middle. */
  value: string;
  caption: string;
  /** The whole chart in words, for screen readers. */
  label: string;
}) {
  const colors = useColors();
  const { page } = useAccent();
  const present = slices.filter((s) => s.value);
  const sum = (some: Slice<K>[]) => some.reduce((n, s) => n + s.value, 0);
  const ends = present.map((_, i) => sum(present.slice(0, i + 1)) / sum(present));

  const press = ({ nativeEvent }: GestureResponderEvent) => {
    // Browsers report clicks with offsetX and offsetY instead.
    const { offsetX, offsetY } = nativeEvent as unknown as { offsetX: number; offsetY: number };
    const x = (nativeEvent.locationX ?? offsetX) - size / 2;
    const y = (nativeEvent.locationY ?? offsetY) - size / 2;
    const at = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    const hit = Math.hypot(x, y) < r - thickness / 2 ? undefined : present[ends.findIndex((end) => at <= end)]?.key;
    onSelect(hit === undefined || hit === selected ? null : hit);
  };

  // Every slice starts at the top and lies on top of the longer ones, so that edges glide when the numbers change.
  const layers = present.map((slice, i) => ({ slice, end: ends[i] })).reverse();
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={size} height={size} style={{ pointerEvents: 'none' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={page} strokeWidth={thickness} />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          {layers.map(({ slice, end }) => (
            <G key={slice.key}>
              {end < 1 ? <Arc end={end + gap} color={colors.surface} /> : null}
              <Arc end={end} color={selected && selected !== slice.key ? slice.faded : slice.color} />
            </G>
          ))}
          {present.length > 1 ? <Arc end={gap} color={colors.surface} /> : null}
        </G>
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
        <T kind="heading" size={38} accessibilityRole="none">{value}</T>
        <T kind="small">{caption}</T>
      </View>
      <Pressable testID="pie" accessible={false} tabIndex={-1} onPress={press} style={{ position: 'absolute', inset: 0 }} />
    </View>
  );
}
