import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useColors } from '@/components/look';
import { T, useAccent } from '@/components/ui';
import { roughly } from '@/lib/money';
import { radius, space } from '@/theme';
import type { Point } from './plans';

const height = 150;
const top = 8;

/** A line for what is likely, a band for how far off it may be, and a dashed line for what was put in. Tap a year to read it. */
export function GrowthChart({ points }: { points: Point[] }) {
  const colors = useColors();
  const accent = useAccent();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const last = points.length - 1;
  const at = Math.min(picked ?? last, last);
  const max = Math.max(1, ...points.map((p) => p.high));
  const min = Math.min(0, ...points.map((p) => p.low));
  const x = (i: number) => 5 + (i / last) * (width - 10);
  const y = (value: number) => top + (1 - (value - min) / (max - min)) * (height - top - 6);
  const line = (value: (p: Point) => number, list = points.map((_, i) => i)) => list.map((i, n) => `${n ? 'L' : 'M'}${x(i).toFixed(1)} ${y(value(points[i])).toFixed(1)}`).join('');
  const back = points.map((_, i) => last - i);
  const point = points[at];
  const press = ({ nativeEvent }: GestureResponderEvent) => {
    // Browsers report clicks with offsetX instead.
    const where = nativeEvent.locationX ?? (nativeEvent as unknown as { offsetX: number }).offsetX;
    setPicked(Math.max(0, Math.min(last, Math.round(((where - 5) / (width - 10)) * last))));
  };
  const words = `${point.year ? `In ${point.year} ${point.year === 1 ? 'year' : 'years'}` : 'Now'}: likely ${roughly(point.likely)}, between ${roughly(point.low)} and ${roughly(point.high)}. Put in: ${roughly(point.paid)}.`;
  return (
    <View style={{ gap: space.s }}>
      <View style={styles.numbers}>
        <View style={{ flexGrow: 1 }}>
          <T kind="small" size={13}>{point.year ? `In ${point.year} ${point.year === 1 ? 'year' : 'years'}, ${new Date().getFullYear() + point.year}` : 'Now'}</T>
          <T kind="title" size={32} accessibilityRole="none">{roughly(point.likely)}</T>
        </View>
        <View style={{ gap: 2 }}>
          <Key color={accent.strong} text={`Likely ${roughly(point.likely)}`} />
          <Key color={accent.soft} thick text={`${roughly(point.low)} to ${roughly(point.high)}`} />
          <Key color={colors.muted} dashed text={`Put in ${roughly(point.paid)}`} />
        </View>
      </View>
      <Pressable onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={press} accessibilityRole="image" accessibilityLabel={words} style={{ height }}>
        {width ? (
          <Svg width={width} height={height} style={{ pointerEvents: 'none' }}>
            <Path d={`${line((p) => p.high)}${line((p) => p.low, back).replace('M', 'L')}Z`} fill={accent.soft} />
            <Line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke={colors.line} strokeWidth={1} />
            <Path d={line((p) => p.paid)} fill="none" stroke={colors.muted} strokeWidth={2} strokeDasharray="5 5" />
            <Path d={line((p) => p.likely)} fill="none" stroke={accent.strong} strokeWidth={2.5} strokeLinejoin="round" />
            <Line x1={x(at)} x2={x(at)} y1={top} y2={y(min)} stroke={accent.strong} strokeWidth={1} opacity={0.35} />
            <Circle cx={x(at)} cy={y(point.likely)} r={5} fill={accent.strong} stroke={colors.surface} strokeWidth={2} />
          </Svg>
        ) : null}
      </Pressable>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T kind="small" size={12}>Now</T><T kind="small" size={12}>Tap a year to read it</T><T kind="small" size={12}>{last} years</T>
      </View>
    </View>
  );
}

const Key = ({ color, text, thick, dashed }: { color: string; text: string; thick?: boolean; dashed?: boolean }) => {
  const colors = useColors();
  return (
  <View style={styles.key}>
    <View style={{ width: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
      {dashed ? [0, 1, 2].map((i) => <View key={i} style={{ width: 4, height: 2, backgroundColor: color }} />) : <View style={{ width: 16, height: thick ? 10 : 3, borderRadius: thick ? 3 : 2, backgroundColor: color }} />}
    </View>
    <T kind="small" size={12.5} color={colors.ink}>{text}</T>
  </View>
);
};

const styles = StyleSheet.create({
  numbers: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.s },
});
