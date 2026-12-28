import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Marker, useBreath } from '@/components/badge';
import { Press } from '@/components/motion';
import { Lock } from '@/components/premium';
import { Icon, T, useLook, type IconName } from '@/components/ui';
import type { Dot } from '@/features/news/api';
import type { useSpot } from '@/features/tour/spots';
import { glow, jewelOf } from '@/theme';
import { comb, hexagon, type Cell } from './comb';
import type { Summary } from './summaries';

export interface CombCell { id: string; title: string; label: string; fill: string; icon: IconName; /** Instead of the icon. */ draw?: (color: string, size: number) => ReactNode; summary?: Pick<Summary, 'short'>; premium?: boolean; dot?: Dot; open: boolean; onPress: () => void }

/** Every space as a cell of one honeycomb: its icon, its name and how it is doing. */
export function Comb({ cells }: { cells: CombCell[] }) {
  const [width, setWidth] = useState(0);
  const places = comb(cells.length, width);
  return (
    <View testID="comb" onLayout={(e) => setWidth(Math.min(460, Math.floor(e.nativeEvent.layout.width)))} style={{ alignItems: 'center' }}>
      <View style={{ width, height: places.height }}>{width ? cells.map((c, i) => <One key={c.id} cell={c} place={places.cells[i]} />) : null}</View>
    </View>
  );
}

/** `small`: for around the clock. All of them are the same quiet cell, and only the icon has a colour. */
export function One({ cell, place, small, spot }: { cell: CombCell; place: Cell; small?: boolean; spot?: ReturnType<typeof useSpot> }) {
  const { mode, colors } = useLook();
  const { mark } = jewelOf(cell.fill, mode);
  const { width, height } = place;
  const { id, title, label, icon, draw, summary, premium, dot, open, onPress } = cell;
  const urgent = dot?.level === 'red';
  const short = summary?.short;
  // Half a word says nothing.
  const says = short && (!small || short.length * 5.6 < width - 6) ? short : '';
  const size = small ? Math.min(13, (width - 8) / (title.length * 0.56)) : 16;
  return (
    <View ref={spot} collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', left: place.x, top: place.y, width, height }}>
      <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path testID={`cell-${id}`} d={hexagon(width, height, 0.8)} fill={colors.surface} stroke={open ? mark : colors.line} strokeWidth={open ? 2.5 : 1.2} />
      </Svg>
      {urgent && !open ? <Glow {...place} /> : null}
      <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={onPress} style={[styles.press, small ? { top: 0, height } : { top: Math.min(height * 0.1, (height - 80) / 2), height: Math.max(80, height * 0.78) }]}>
        <View style={{ height: small ? 25 : 34, justifyContent: 'center' }}>{draw?.(mark, small ? 27 : 38) ?? <Icon name={icon} size={small ? 21 : 28} color={mark} />}</View>
        <T strong size={size} color={colors.ink} numberOfLines={1} allowFontScaling={false} style={{ lineHeight: small ? 17 : 21 }}>{title}</T>
        {says ? <T size={small ? 10.5 : 12} color={colors.muted} numberOfLines={1} allowFontScaling={false} style={{ maxWidth: width * 0.86, lineHeight: small ? 13 : 16 }}>{says}</T> : null}
      </Press>
      {premium ? <View pointerEvents="none" style={{ position: 'absolute', left: width * 0.14, top: height * 0.25 }}><Lock color={mark} /></View> : null}
      <View pointerEvents="none" style={{ position: 'absolute', right: width * 0.1, top: height * 0.13 }}><Marker dot={dot} style={{ position: 'relative' }} /></View>
    </View>
  );
}

/** The light around a cell with something that can't wait. */
function Glow({ width, height }: Cell) {
  const { line } = glow[useLook().mode];
  return (
    <Animated.View testID="halo" aria-hidden style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }, useBreath()]}>
      <Svg width={width} height={height}>
        <Path d={hexagon(width, height, 4)} fill="none" stroke={line} strokeOpacity={0.16} strokeWidth={8} />
        <Path d={hexagon(width, height, 1.5)} fill="none" stroke={line} strokeOpacity={0.9} strokeWidth={2} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ press: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' } });
