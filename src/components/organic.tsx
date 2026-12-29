import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { hexagon } from '@/features/spaces/orbit';

/** Shapes like pebbles and hills instead of boxes, for what comes up over a page. */
export const pebble = { borderTopLeftRadius: 58, borderTopRightRadius: 40, borderBottomRightRadius: 62, borderBottomLeftRadius: 44 } as const;
/** The same, for something as tall as one line. */
export const stone = { borderTopLeftRadius: 24, borderTopRightRadius: 18, borderBottomRightRadius: 26, borderBottomLeftRadius: 20 } as const;

/** A card, as round as someone chose, and a little uneven, as if it was drawn by hand. Square stays square. */
export const rounded = (corner: number) => (corner < 8 ? { borderRadius: corner } : { borderTopLeftRadius: corner * 1.5, borderTopRightRadius: corner * 0.95, borderBottomRightRadius: corner * 1.65, borderBottomLeftRadius: corner * 1.15 });

export const crestHeight = 46;
/** The top of a sheet: a hill on the left that rolls down to the right. It lies on top of what it belongs to. */
export function Crest({ color, most = Infinity }: { color: string; /** How wide the sheet can get. */ most?: number }) {
  const w = Math.min(useWindowDimensions().width, most);
  const h = crestHeight;
  const at = (x: number, y: number) => `${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 1 - h, height: h }}>
      <Svg width={w} height={h}>
        <Path d={`M${at(0, 0.62)}C${at(0.05, 0.2)} ${at(0.1, 0.02)} ${at(0.2, 0.02)}C${at(0.38, 0.02)} ${at(0.46, 0.86)} ${at(0.68, 0.8)}C${at(0.83, 0.76)} ${at(0.9, 0.4)} ${at(1, 0.62)}L${at(1, 1)}L${at(0, 1)}Z`} fill={color} />
      </Svg>
    </View>
  );
}

/** A cell of the honeycomb with something in it. */
export function Cell({ width, fill, line, children }: { width: number; fill: string; line?: string; children: ReactNode }) {
  const height = width * 1.15;
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}><Path d={hexagon(width, height, 1, 0.24)} fill={fill} stroke={line} strokeWidth={line ? 1.2 : 0} /></Svg>
      <View style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </View>
  );
}
