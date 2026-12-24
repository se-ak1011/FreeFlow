import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { useColors } from './look';

/** Every drawing is this wide and high, standing on the ground at the bottom. */
const w = 64;
const h = 84;
const ground = h - 3;
const Ground = () => {
  const colors = useColors();
  return <Rect x={2} y={ground} width={w - 4} height={2} rx={1} fill={colors.line} />;
};

interface Art { value: number; max: number; color: string; faded: string }

/** A mountain that is higher the more there is, with snow on the high ones. */
export function Mountain({ value, max, color, faded }: Art) {
  const top = ground - Math.max(10, (value / max) * (h - 10));
  const snow = top + 18;
  /** Half the width of the mountain where the snow ends. */
  const edge = ((snow - top) / (ground - top)) * (w / 2 - 3);
  return (
    <Animated.View entering={FadeInDown.duration(400)}>
      <Svg width={w} height={h}>
        {value ? <Path d={`M3 ${ground} L${w / 2} ${top} L${w - 3} ${ground} Z`} fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" /> : null}
        {value && ground - top > 34 ? (
          <Path d={`M${w / 2} ${top} L${w / 2 + edge} ${snow} L${w / 2 + edge / 3} ${snow - 4} L${w / 2} ${snow + 1} L${w / 2 - edge / 3} ${snow - 4} L${w / 2 - edge} ${snow} Z`} fill={faded} stroke={faded} strokeWidth={2} strokeLinejoin="round" />
        ) : null}
        <Ground />
      </Svg>
    </Animated.View>
  );
}

const petals = Array.from({ length: 6 }, (_, i) => (i / 6) * 2 * Math.PI);

/** A flower that is taller the more there is. */
export function Flower({ value, max, color, faded }: Art) {
  const colors = useColors();
  const top = ground - 18 - (value / max) * (h - 38);
  const leaf = (top + ground) / 2 + 6;
  return (
    <Animated.View entering={ZoomIn.duration(450)} style={{ transformOrigin: 'bottom' }}>
      <Svg width={w} height={h}>
        {value ? (
          <G>
            <Path d={`M${w / 2} ${ground} V${top}`} stroke={color} strokeWidth={3} strokeLinecap="round" />
            <Ellipse cx={w / 2 + 7} cy={leaf} rx={7} ry={3.5} fill={color} transform={`rotate(-25 ${w / 2 + 7} ${leaf})`} />
            {petals.map((a) => <Circle key={a} cx={w / 2 + 8.5 * Math.cos(a)} cy={top + 8.5 * Math.sin(a)} r={6} fill={color} stroke={colors.surface} strokeWidth={1} />)}
            <Circle cx={w / 2} cy={top} r={5.5} fill={faded} stroke={colors.surface} strokeWidth={1} />
          </G>
        ) : null}
        <Ground />
      </Svg>
    </Animated.View>
  );
}

const perRow = 4;
const jarHolds = 20;

/** A jar with a marble for everything that is in it, until it is full. The number above it keeps counting. */
export function Jar({ value, color }: Art) {
  const colors = useColors();
  return (
    <Animated.View entering={FadeInDown.duration(400)}>
      <Svg width={w} height={h}>
        <Rect x={12} y={4} width={w - 24} height={8} rx={3} fill={colors.muted} opacity={0.35} />
        <Rect x={5} y={13} width={w - 10} height={h - 16} rx={11} fill={colors.surface} stroke={colors.muted} strokeOpacity={0.45} strokeWidth={2} />
        {Array.from({ length: Math.min(value, jarHolds) }, (_, i) => {
          const row = Math.floor(i / perRow);
          return <Circle key={i} cx={13.5 + (i % perRow) * 12 + (row % 2 ? 1 : 0)} cy={ground - 11 - row * 12} r={5.2} fill={color} />;
        })}
      </Svg>
    </Animated.View>
  );
}
