import Svg, { Circle, G, Path } from 'react-native-svg';
import { useColors } from './look';

/** What changes with the mood, from 1 (very low) to 5 (very good). Eyes are holes, so they take the colour behind them. */
const moods: Record<number, { eyes: string; mouth: string; more?: string }> = {
  // Knocked out: crosses, and a crack.
  1: { eyes: 'M12.5 19.5 l7 7 M19.5 19.5 l-7 7 M28.5 19.5 l7 7 M35.5 19.5 l-7 7', mouth: 'M18 39.5 Q24 34.5 30 39.5', more: 'M27 4.5 l-2.5 4.5 l4 2.5 l-2.5 4' },
  // Drooping.
  2: { eyes: 'M11 24.5 L20.5 19.5 Q22 27 16.5 27.8 Q12 28 11 24.5 Z M37 24.5 L27.5 19.5 Q26 27 31.5 27.8 Q36 28 37 24.5 Z', mouth: 'M18.5 39 Q24 36 29.5 39' },
  // Just there.
  3: { eyes: 'M16 18 a5 5.5 0 1 0 0.01 0 Z M32 18 a5 5.5 0 1 0 0.01 0 Z', mouth: 'M18.5 38 H29.5' },
  4: { eyes: 'M16 17.5 a5.3 6 0 1 0 0.01 0 Z M32 17.5 a5.3 6 0 1 0 0.01 0 Z', mouth: 'M17.5 36.5 Q24 41.5 30.5 36.5' },
  // Eyes shut from laughing.
  5: { eyes: 'M11 25 Q16 16.5 21 25 M27 25 Q32 16.5 37 25', mouth: 'M16.5 35.5 Q24 45 31.5 35.5 Z' },
};
const lined = new Set([1, 5]);

/** A skull in the mood you're in. */
export function Skull({ mood, size, color, behind }: { mood: number; size: number; color?: string; /** What it is drawn on. */ behind?: string }) {
  const colors = useColors();
  const bone = color ?? colors.ink;
  const hole = behind ?? colors.surface;
  const { eyes, mouth, more } = moods[mood] ?? moods[3];
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M24 3 C11.5 3 4 11 4 21.5 C4 28 7 31.5 11.5 33.5 V41 Q11.5 45.5 16 45.5 H32 Q36.5 45.5 36.5 41 V33.5 C41 31.5 44 28 44 21.5 C44 11 36.5 3 24 3 Z" fill={bone} />
      <Path d={eyes} fill={lined.has(mood) ? 'none' : hole} stroke={lined.has(mood) ? hole : 'none'} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M24 27 L21.6 31.4 H26.4 Z" fill={hole} />
      <Path d={mouth} fill={mood === 5 ? hole : 'none'} stroke={hole} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      {more ? <Path d={more} fill="none" stroke={hole} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /> : null}
      {mood === 4 ? <G>{[16.7, 32.7].map((x) => <Circle key={x} cx={x + 1} cy={21.5} r={1.4} fill={bone} />)}</G> : null}
    </Svg>
  );
}
