import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Marker } from '@/components/badge';
import { Press } from '@/components/motion';
import { Lock } from '@/components/premium';
import { T, useLook } from '@/components/ui';
import type { Dot } from '@/features/news/api';
import { gemOf, glow } from '@/theme';
import { comb, hexagon, type Cell } from './comb';
import { faceOf } from './faces';
import type { Summary } from './summaries';

export interface CombCell { id: string; title: string; label: string; fill: string; summary?: Pick<Summary, 'short'>; premium?: boolean; dot?: Dot; open: boolean; onPress: () => void; /** Kept under a finger. */ onHold?: () => void }

/** Every space as a cell of one honeycomb: its colour, its name and how it is doing. */
export function Comb({ cells }: { cells: CombCell[] }) {
  const [width, setWidth] = useState(0);
  const places = comb(cells.length, width);
  return (
    <View testID="comb" onLayout={(e) => setWidth(Math.min(460, Math.floor(e.nativeEvent.layout.width)))} style={{ alignItems: 'center' }}>
      <View style={{ width, height: places.height }}>{width ? cells.map((c, i) => <One key={c.id} cell={c} place={places.cells[i]} />) : null}</View>
    </View>
  );
}

/** `small`: for around the wheel. Its colour says which space it is. What can be seen, such as the time, is shown instead of named. */
export function One({ cell, place, small }: { cell: CombCell; place: Cell; small?: boolean }) {
  const gem = gemOf(cell.fill, useLook().mode);
  const { width, height } = place;
  const { id, title, label, summary, premium, dot, open, onPress, onHold } = cell;
  const Face = faceOf[id];
  const urgent = dot?.level === 'red';
  const says = summary?.short ?? '';
  const size = Math.min(small ? 13.5 : 17, (width - 7) / (title.length * 0.57));
  const under = Math.min(small ? 11.5 : 13.5, (width * 0.94) / (says.length * 0.54));
  return (
    <View collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', left: place.x, top: place.y, width, height }}>
      <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path testID={`cell-${id}`} d={hexagon(width, height, 0.8)} fill={gem.base} stroke={open ? gem.ink : gem.rim} strokeWidth={open ? 2.5 : 1.5} />
      </Svg>
      {urgent && !open ? <Pressing {...place} /> : null}
      <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={onPress} onLongPress={onHold} style={styles.press}>
        {Face ? <Face size={width} {...gem} /> : <>
          <T strong size={size} color={gem.ink} numberOfLines={1} allowFontScaling={false} style={{ lineHeight: size * 1.35 }}>{title}</T>
          {/* Too small to read says nothing. */}
          {says && under >= 9.5 ? <T size={under} color={gem.mark} numberOfLines={1} allowFontScaling={false} style={{ maxWidth: width * 0.96, lineHeight: under * 1.35 }}>{says}</T> : null}
        </>}
      </Press>
      {premium ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: height * 0.13, alignItems: 'center' }}><Lock color={gem.mark} /></View> : null}
      <View pointerEvents="none" style={{ position: 'absolute', right: width * 0.04, top: height * 0.1 }}><Marker dot={dot} style={{ position: 'relative' }} /></View>
    </View>
  );
}

/** The line around a cell with something that can't wait. */
function Pressing({ width, height }: Cell) {
  return (
    <Svg testID="halo" aria-hidden pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}>
      <Path d={hexagon(width, height, 0.8)} fill="none" stroke={glow[useLook().mode].line} strokeWidth={2} />
    </Svg>
  );
}

const styles = StyleSheet.create({ press: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' } });
