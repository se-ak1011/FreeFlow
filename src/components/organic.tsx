import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { hexagon, longCell } from '@/features/spaces/orbit';

/** Uneven like a pebble instead of a box, for something as tall as one line. */
export const stone = { borderTopLeftRadius: 24, borderTopRightRadius: 18, borderBottomRightRadius: 26, borderBottomLeftRadius: 20 } as const;

/** A card, as round as someone chose, and a little uneven, as if it was drawn by hand. Square stays square. */
export const rounded = (corner: number) => (corner < 8 ? { borderRadius: corner } : { borderTopLeftRadius: corner * 1.5, borderTopRightRadius: corner * 0.95, borderBottomRightRadius: corner * 1.65, borderBottomLeftRadius: corner * 1.15 });

/** The honeycomb cell behind something that comes up over a page. `size` is that of what it lies behind. */
export function LongCell({ size, top, bottom, fill, line }: { size: Size; /** How far its points stand out. */ top: number; bottom: number; fill: string; line: string }) {
  if (!size.width || !size.height) return null;
  return <Svg pointerEvents="none" width={size.width} height={size.height} style={StyleSheet.absoluteFill}><Path d={longCell(size.width, size.height, top, bottom, 1)} fill={fill} stroke={line} strokeWidth={1.5} /></Svg>;
}
export interface Size { width: number; height: number }
/** The size of something, once it is on the screen. */
export function useSize(): [Size, (e: LayoutChangeEvent) => void] {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  return [size, (e) => { const { width, height } = e.nativeEvent.layout; setSize((was) => (was.width === width && was.height === height ? was : { width, height })); }];
}

/** How far a shadow reaches beyond its cell. */
export const reach = 14;
/** How much of its colour a shadow has so far from its cell. It fades out slowly, so that nobody sees where it ends. */
const shade = (away: number) => 0.4 * (1 - away / reach) ** 2;
/** Soft, without a filter, which not every phone can draw: see-through shapes on top of each other, a single point apart, or a sharp screen shows them as stripes. */
const softly = Array.from({ length: reach }, (_, i) => reach - i).map((away) => [2 * away, (shade(away - 1) - shade(away)) / (1 - shade(away))] as const);
/** The colour that lies around a cell like a shadow. Next to others, all shadows go under all cells. */
export function Shadow({ width, height, color, x = 0, y = 0 }: { width: number; height: number; color: string; x?: number; y?: number }) {
  const shape = hexagon(width - 4, height - 4);
  return (
    <Svg pointerEvents="none" width={width + 2 * reach} height={height + 2 * reach} style={{ position: 'absolute', left: x - reach, top: y - reach }}>
      <G transform={`translate(${reach + 2} ${reach + 5})`}>{softly.map(([wide, share]) => <Path key={wide} d={shape} fill={color} fillOpacity={share} stroke={color} strokeOpacity={share} strokeWidth={wide} strokeLinejoin="round" />)}</G>
    </Svg>
  );
}

/** A cell of the honeycomb with something in it. */
export function Cell({ width, fill, line, shadow, children }: { width: number; fill: string; line?: string; shadow?: string; children: ReactNode }) {
  const height = width * 1.15;
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      {shadow ? <Shadow width={width} height={height} color={shadow} /> : null}
      <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}><Path d={hexagon(width, height, 1, 0.24)} fill={fill} stroke={line} strokeWidth={line ? 1.2 : 0} /></Svg>
      <View style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </View>
  );
}
