import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Marker, useBreath } from '@/components/badge';
import { Press } from '@/components/motion';
import { Lock } from '@/components/premium';
import { T, useLook } from '@/components/ui';
import type { Dot } from '@/features/news/api';
import type { useSpot } from '@/features/tour/spots';
import { glow } from '@/theme';
import { comb, hexagon, type Cell } from './comb';
import type { Summary } from './summaries';

export interface CombCell { id: string; title: string; label: string; fill: string; summary?: Summary; premium?: boolean; dot?: Dot; open: boolean; onPress: () => void }

/** Every space as a cell of one honeycomb, each in its own colour with a drawing of how it is doing. */
export function Comb({ cells }: { cells: CombCell[] }) {
  const [width, setWidth] = useState(0);
  const places = comb(cells.length, width);
  return (
    <View testID="comb" onLayout={(e) => setWidth(Math.min(460, Math.floor(e.nativeEvent.layout.width)))} style={{ alignItems: 'center' }}>
      <View style={{ width, height: places.height }}>{width ? cells.map((c, i) => <One key={c.id} cell={c} place={places.cells[i]} />) : null}</View>
    </View>
  );
}

/** `small`: only its drawing and its name, for around the clock. */
export function One({ cell, place, small, spot }: { cell: CombCell; place: Cell; small?: boolean; spot?: ReturnType<typeof useSpot> }) {
  const { mode, colors } = useLook();
  const { width, height } = place;
  const { id, title, label, fill, summary, premium, dot, open, onPress } = cell;
  const urgent = dot?.level === 'red';
  return (
    <View ref={spot} collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', left: place.x, top: place.y, width, height }}>
      <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs><LinearGradient id={`cell-${id}`} x1="0" y1="0" x2="0.6" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={mode === 'dark' ? 0.07 : 0.05} /><Stop offset="0.5" stopColor="#000000" stopOpacity={0} /><Stop offset="1" stopColor="#000000" stopOpacity={0.22} /></LinearGradient></Defs>
        <Path d={hexagon(width, height)} fill={fill} />
        <Path d={hexagon(width, height)} fill={`url(#cell-${id})`} />
        {open ? <Path d={hexagon(width, height, 1.5)} fill="none" stroke={mode === 'dark' ? '#FFFFFF' : colors.ink} strokeWidth={3} /> : null}
      </Svg>
      {urgent && !open ? <Glow {...place} /> : null}
      <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={onPress} style={[styles.press, small ? { top: 0, height } : { top: Math.min(height * 0.1, (height - 80) / 2), height: Math.max(80, height * 0.78) }]}>
        {small ? <View style={{ height: height * 0.42, justifyContent: 'center', transform: [{ scale: (height * 0.42) / 46 }] }}>{summary?.glance?.draw}</View> : summary?.glance?.draw}
        <T kind="heading" size={small ? Math.min(12.5, (width - 10) / (title.length * 0.58)) : 17} color="#FFFFFF" accessibilityRole="none" numberOfLines={1} allowFontScaling={false} style={{ paddingHorizontal: small ? 4 : 3, lineHeight: small ? 16 : 21 }}>{title}</T>
        {small ? null : <T kind="small" size={12} color="#FFFFFF" numberOfLines={1} allowFontScaling={false} style={{ maxWidth: width * 0.8, lineHeight: 15 }}>{summary?.glance?.short}</T>}
      </Press>
      {premium ? <View pointerEvents="none" style={{ position: 'absolute', left: width * 0.12, top: height * 0.24 }}><Lock color="#FFFFFF" /></View> : null}
      <View pointerEvents="none" style={{ position: 'absolute', right: width * 0.1, top: height * 0.15 }}><Marker dot={dot} style={{ position: 'relative' }} /></View>
    </View>
  );
}

/** The light around a cell with something that can't wait. */
function Glow({ width, height }: Cell) {
  const { line } = glow[useLook().mode];
  return (
    <Animated.View testID="halo" aria-hidden style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }, useBreath()]}>
      <Svg width={width} height={height}>
        <Path d={hexagon(width, height, 4)} fill="none" stroke={line} strokeOpacity={0.3} strokeWidth={8} />
        <Path d={hexagon(width, height, 1.5)} fill="none" stroke={line} strokeWidth={3} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ press: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' } });
