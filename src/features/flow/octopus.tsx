import Svg, { Circle, Path } from 'react-native-svg';

/** Flow's face, until the real mascot is drawn: replace only what is in here. `eyes` is the colour behind it. */
export function Octopus({ size, color, eyes }: { size: number; color: string; eyes: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <Path d="M16 2.5c-5.6 0-9.3 4-9.3 9 0 3 1.3 5 2.6 6.8 1 1.4 1.2 2.7 1.2 3.7h11c0-1 .2-2.3 1.2-3.7 1.3-1.8 2.6-3.8 2.6-6.8 0-5-3.7-9-9.3-9z" fill={color} />
      <Path d="M10.8 19.5c-.6 3-2.6 4.4-4.8 4.2-2-.2-3.2-2-2.2-3.6M13.3 21c0 4-1.3 7.3-4.3 7.8-1.5.2-2.6-.7-2.6-1.9M18.7 21c0 4 1.3 7.3 4.3 7.8 1.5.2 2.6-.7 2.6-1.9M21.2 19.5c.6 3 2.6 4.4 4.8 4.2 2-.2 3.2-2 2.2-3.6M16 21v7.5" stroke={color} strokeWidth={2.7} strokeLinecap="round" fill="none" />
      <Circle cx={12.6} cy={12.6} r={1.9} fill={eyes} />
      <Circle cx={19.4} cy={12.6} r={1.9} fill={eyes} />
      <Path d="M14 16.2c1.2 1.2 2.8 1.2 4 0" stroke={eyes} strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
