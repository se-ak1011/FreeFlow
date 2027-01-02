import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import glyphs from './glyphs.json';
import { around, outline, type Glyphs, type Surface, type Words } from './letters';
import scene from './scene.json';

const letters = glyphs as unknown as Glyphs;
/** What can be written on, room by room. */
export const surfaces = scene.rooms as unknown as Record<keyof typeof scene.rooms, Record<string, Surface>>;
/** The pictures are a thousand wide and this high. */
export const tall = 2340 / 1.08;

/** Words on something in the picture, as if they were always there: they follow the page, the tape or the sign. `scale`: how large the picture is. */
export function Writing({ on, words, scale }: { on: Surface; words: Words[]; scale: number }) {
  const key = JSON.stringify(words);
  const lines = useMemo(() => (JSON.parse(key) as Words[]).map((w) => ({ color: w.color, d: outline(on, w, letters) })), [on, key]);
  const box = around(on, 8);
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ position: 'absolute', left: box.x * scale, top: box.y * scale, width: box.width * scale, height: box.height * scale }}>
      <Svg width={box.width * scale} height={box.height * scale} viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}>
        {lines.map((l, i) => <Path key={i} d={l.d} fill={l.color} />)}
      </Svg>
    </View>
  );
}

/** Something in the picture that opens: as large as it is, and never too small for a finger. */
export function spotOf(on: Surface, scale: number, least = 46) {
  const box = around(on);
  const [width, height] = [Math.max(least, box.width * scale), Math.max(least, box.height * scale)];
  return { position: 'absolute' as const, left: (box.x + box.width / 2) * scale - width / 2, top: (box.y + box.height / 2) * scale - height / 2, width, height };
}
