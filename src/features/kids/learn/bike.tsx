import Svg, { Circle, Path } from 'react-native-svg';
import { paper } from '../parts';
import { useKid } from '../kid';
import type { Fills } from '../scene';
import { bikeArt, type BikeType, type Tone } from './bike-art';

/** One of the eight, in a colour of the look. */
export function Bike({ type, width, colour, paint, shadow, dots, chosen }: {
  type: BikeType; width: number; colour?: number; /** A colour of its own instead. */ paint?: string;
  /** Only its shape. */
  shadow?: boolean;
  /** Where to look, and which of them now. */
  dots?: readonly (readonly [number, number])[]; chosen?: number;
}) {
  const { colours } = useKid();
  const own = paint ?? colours.c[colour ?? 0];
  const dark = colours.dark ? '#141A2A' : '#2E3536';
  const tones: Record<Tone, string> = { paint: own, second: colours.dark ? '#5A6786' : '#2B4452', dark, metal: '#7F8F97', light: '#C6D0D4', lamp: '#F6E3A6', red: '#D66A52' };
  const of = (tone: Tone) => (shadow ? dark : tones[tone]);
  return (
    <Svg width={width} height={width * 0.6} viewBox="0 0 400 240" aria-hidden>
      {bikeArt[type].map((s, i) => (s.kind === 'shape' ? <Path key={i} d={s.d} fill={of(s.tone)} stroke={own === '#33363B' && s.tone === 'paint' ? '#7F8F97' : undefined} strokeWidth={1.5} />
        : s.kind === 'dot' ? <Path key={i} d={s.d} fill={of('dark')} />
          : <Path key={i} d={s.d} fill="none" stroke={of(s.tone)} strokeWidth={s.wide} strokeLinecap={s.kind === 'line' && s.dash ? 'butt' : 'round'} strokeLinejoin="round" strokeDasharray={s.kind === 'line' ? s.dash : undefined} />))}
      {dots?.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={i === chosen ? 11 : 6.5} fill={i === chosen ? colours.c[1] : colours.cell} stroke={i === chosen ? colours.cell : own} strokeWidth={3} />)}
    </Svg>
  );
}

/** The same bike as a colouring page: every part of it can be filled. */
export function BikePage({ type, width, fills, onFill }: { type: BikeType; width: number; fills: Fills; onFill?: (area: number) => void }) {
  const ink = '#2E3536';
  const press = (i: number) => onFill && (() => onFill(i));
  return (
    <Svg width={width} height={width * 0.6} viewBox="0 0 400 240">
      {bikeArt[type].map((s, i) => {
        if (s.kind === 'shape') return <Path key={i} d={s.d} fill={fills[i] ?? paper} stroke={ink} strokeWidth={2.6} strokeLinejoin="round" onPress={press(i)} />;
        if (s.kind === 'dot') return <Path key={i} d={s.d} fill={ink} pointerEvents="none" />;
        if (s.kind === 'rod') return [<Path key={`${i}o`} d={s.d} fill="none" stroke={ink} strokeWidth={s.wide + 5} strokeLinecap="round" strokeLinejoin="round" />, <Path key={i} d={s.d} fill="none" stroke={fills[i] ?? paper} strokeWidth={s.wide} strokeLinecap="round" strokeLinejoin="round" onPress={press(i)} />];
        return s.plain ? null : <Path key={i} d={s.d} fill="none" stroke={ink} strokeWidth={s.tone === 'dark' ? s.wide : 2} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />;
      })}
    </Svg>
  );
}
