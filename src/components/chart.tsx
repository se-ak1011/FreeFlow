import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import type { ChartStyle } from '@/lib/types';
import { colors, radius, space } from '@/theme';
import type { IconName } from './ui';
import { Press } from './motion';
import { Pie, type Slice } from './pie';
import { T } from './ui';

export const chartStyles: { value: ChartStyle; label: string; icon: IconName }[] = [
  { value: 'ring', label: 'Pie', icon: 'pie-chart' }, { value: 'bars', label: 'Bars', icon: 'align-left' }, { value: 'piles', label: 'Piles', icon: 'layers' },
  { value: 'bubbles', label: 'Bubbles', icon: 'circle' }, { value: 'numbers', label: 'Numbers', icon: 'hash' },
];

export interface Part<K extends string> extends Slice<K> { label: string }

const highest = 9;
const grow = LinearTransition.duration(400);
const isLight = (hex: string) => [1, 3, 5].reduce((sum, i, n) => sum + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][n], 0) > 160;

/** The same numbers in the style someone likes best. Each part has its name and number in words, and tapping it selects it. */
export function Chart<K extends string>({ style, parts, selected, onSelect, value, caption }: {
  style: ChartStyle;
  parts: Part<K>[];
  selected: K | null;
  onSelect: (key: K | null) => void;
  /** The headline number, in the middle of the ring. */
  value: string;
  caption: string;
}) {
  const max = Math.max(1, ...parts.map((p) => p.value));
  const colorOf = (p: Part<K>) => (selected && selected !== p.key ? p.faded : p.color);
  const press = (p: Part<K>) => ({
    accessibilityRole: 'button' as const, accessibilityLabel: `${p.label}: ${p.value}`, accessibilityState: { selected: selected === p.key },
    onPress: () => onSelect(selected === p.key ? null : p.key),
  });

  if (style === 'ring') {
    return (
      <View style={styles.ring}>
        <Pie selected={selected} onSelect={onSelect} slices={parts} value={value} caption={caption}
          label={`${value} ${caption}. ${parts.map((p) => `${p.label}: ${p.value}`).join(', ')}.`} />
        <View style={styles.legend}>
          {parts.map((p) => (
            <Press key={p.key} {...press(p)} hitSlop={{ top: 2, bottom: 2 }} style={[styles.key, selected === p.key && { backgroundColor: p.faded }]}>
              <View style={[styles.swatch, { backgroundColor: p.color }]} />
              <T kind="small" color={colors.ink} style={{ flex: 1 }}>{p.label}</T>
              <T kind="label">{p.value}</T>
            </Press>
          ))}
        </View>
      </View>
    );
  }

  if (style === 'bars') {
    return (
      <View style={{ gap: space.xs }}>
        {parts.map((p) => (
          <Press key={p.key} {...press(p)} style={styles.barRow}>
            <T kind="small" size={13} color={colors.ink} numberOfLines={1} style={{ width: 96 }}>{p.label}</T>
            <View style={{ flex: 1 }}>
              <Animated.View layout={grow} style={[styles.bar, { width: `${(p.value / max) * 100}%`, minWidth: p.value ? 6 : 2, backgroundColor: p.value ? colorOf(p) : colors.line }]} />
            </View>
            <T kind="label" style={{ minWidth: 26, textAlign: 'right' }}>{p.value}</T>
          </Press>
        ))}
      </View>
    );
  }

  if (style === 'numbers') {
    return (
      <View style={styles.tiles}>
        {parts.map((p) => (
          <Press key={p.key} {...press(p)} style={[styles.tile, { backgroundColor: p.faded }, selected === p.key && { borderColor: p.color }]}>
            <T kind="heading" size={30} accessibilityRole="none">{p.value}</T>
            <T kind="small" size={13} color={colors.ink}>{p.label}</T>
          </Press>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.columns}>
      {parts.map((p) => {
        const across = p.value ? Math.max(30, Math.sqrt(p.value / max) * 74) : 30;
        return (
          <Press key={p.key} {...press(p)} style={styles.column}>
            {style === 'piles' ? (
              <>
                <T kind="label" style={{ textAlign: 'center' }}>{p.value}</T>
                {Array.from({ length: Math.min(p.value, highest) }, (_, i) => (
                  <Animated.View key={i} entering={FadeInDown.delay((highest - i) * 25).duration(250)} style={[styles.block, { backgroundColor: colorOf(p) }, p.value > highest && i === 0 && { opacity: 0.45 }]} />
                ))}
                <View style={styles.floor} />
              </>
            ) : (
              <View style={styles.bubbleSpace}>
                <Animated.View layout={grow} style={[styles.bubble, { width: across, height: across, borderRadius: across / 2 }, p.value ? { backgroundColor: colorOf(p) } : styles.noBubble]}>
                  <T kind="label" color={p.value && !isLight(colorOf(p)) ? '#FFFFFF' : colors.ink}>{p.value}</T>
                </Animated.View>
              </View>
            )}
            <T kind="small" size={12} color={colors.ink} strong={selected === p.key} numberOfLines={2} style={{ textAlign: 'center', minHeight: 34, marginTop: 4 }}>{p.label}</T>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.s },
  legend: { flexGrow: 1, flexBasis: 170 },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 32, paddingHorizontal: space.s, borderRadius: radius.s },
  swatch: { width: 12, height: 12, borderRadius: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 36 },
  bar: { height: 16, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  tile: { flexGrow: 1, flexBasis: '40%', padding: space.m, borderRadius: radius.s, borderWidth: 2, borderColor: 'transparent' },
  columns: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s },
  column: { flex: 1, gap: 2 },
  block: { height: 11, borderRadius: 4 },
  floor: { height: 2, backgroundColor: colors.line },
  bubbleSpace: { height: 78, alignItems: 'center', justifyContent: 'center' },
  bubble: { alignItems: 'center', justifyContent: 'center' },
  noBubble: { borderWidth: 1.5, borderColor: colors.line },
});
