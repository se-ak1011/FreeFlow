import Svg, { Path } from 'react-native-svg';
import { glyphs, type Glyph } from './glyphs';

/** A picture in one colour. */
export function Pic({ name, size, color }: { name: Glyph; size: number; color: string }) {
  const [field, d] = glyphs[name];
  return <Svg width={size} height={size} viewBox={`0 0 ${field} ${field}`} aria-hidden><Path d={d} fill={color} /></Svg>;
}
