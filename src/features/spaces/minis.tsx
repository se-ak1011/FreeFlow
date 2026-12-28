import { createContext, use, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { UrgencyDot } from '@/components/badge';
import { Skull } from '@/components/skull';
import { Icon, T } from '@/components/ui';
import { hands } from '@/features/clock/dial';
import { useNow } from '@/features/clock/store';
import type { Urgency } from '@/theme';

/** Little drawings that say how a space is doing without words, in one colour. */
export const miniSize = 46;
const faint = 0.22;
/** What they are drawn with: the colour of their space. */
export const Ink = createContext('#FFFFFF');
const Box = ({ children }: { children: ReactNode }) => <View style={{ width: miniSize, height: miniSize, marginVertical: -2, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;

/** How many there are, with a dot around it for each: green, orange or red. */
export function Around({ of }: { of: { urgency: Urgency }[] }) {
  const ink = use(Ink);
  const dots = of.slice(0, 10);
  return (
    <Box>
      <Svg width={miniSize} height={miniSize} style={{ position: 'absolute' }}><Circle cx={miniSize / 2} cy={miniSize / 2} r={18} fill="none" stroke={ink} strokeOpacity={faint} strokeWidth={2} /></Svg>
      {dots.map((t, i) => {
        const at = (i / dots.length) * 2 * Math.PI;
        return <View key={i} style={{ position: 'absolute', left: miniSize / 2 + 18 * Math.sin(at) - 6, top: miniSize / 2 - 18 * Math.cos(at) - 6, borderRadius: 6, borderWidth: 1.5, borderColor: ink }}><UrgencyDot value={t.urgency} size={9} /></View>;
      })}
      {of.length ? <T kind="heading" size={19} color={ink} accessibilityRole="none" allowFontScaling={false} style={{ paddingHorizontal: 3 }}>{of.length}</T> : <Icon name="check" size={20} color={ink} />}
    </Box>
  );
}

/** The next seven days, higher when more is planned. */
export function Days({ of }: { of: number[] }) {
  const ink = use(Ink);
  return (
    <Box>
      <Svg width={miniSize} height={miniSize}>
        {of.map((n, i) => { const tall = n ? 10 + Math.min(4, n) * 7 : 4; return <Rect key={i} x={0.5 + i * 6.6} y={42 - tall} width={4.8} height={tall} rx={2} fill={ink} opacity={!n ? faint : i ? 0.72 : 1} />; })}
      </Svg>
    </Box>
  );
}

/** A jar with what there is now. The striped part is for the bills still to come. */
export function Jar({ now, bills, full }: { now: number | null; bills: number; full: number }) {
  const ink = use(Ink);
  const [top, low] = [13, 43];
  const tall = (amount: number) => Math.max(0, Math.min(1, full ? amount / full : 0)) * (low - top);
  const level = tall(now ?? 0);
  const taken = Math.min(level, tall(bills));
  return (
    <Box>
      <Svg width={miniSize} height={miniSize}>
        <Rect x={9.5} y={low - level} width={27} height={level} rx={3} fill={ink} />
        {Array.from({ length: Math.floor(taken / 5) }, (_, i) => <Line key={i} x1={11} x2={35} y1={low - 2 - i * 5} y2={low - 5 - i * 5} stroke="#000000" strokeOpacity={0.42} strokeWidth={2} />)}
        <Path d="M13 4 H33 M14.5 4 V8 Q7.5 10 7.5 16 V39 Q7.5 45 13.5 45 H32.5 Q38.5 45 38.5 39 V16 Q38.5 10 31.5 8 V4" fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        {now === null ? <Path d="M23 21 V33 M17 27 H29" stroke={ink} strokeWidth={2.4} strokeLinecap="round" /> : null}
      </Svg>
    </Box>
  );
}

const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 6.2 : 13; const at = (i * Math.PI) / 5; return `${i ? 'L' : 'M'}${(23 + r * Math.sin(at)).toFixed(1)} ${(23.5 - r * Math.cos(at)).toFixed(1)}`; }).join('') + 'Z';
/** How close a child is to something they save their points for. */
export function Star({ share }: { share: number }) {
  const ink = use(Ink);
  const round = 2 * Math.PI * 20;
  return (
    <Box>
      <Svg width={miniSize} height={miniSize}>
        <Circle cx={23} cy={23} r={20} fill="none" stroke={ink} strokeOpacity={faint} strokeWidth={3.5} />
        {share > 0 ? <Circle cx={23} cy={23} r={20} fill="none" stroke={ink} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={`${round * Math.min(1, share)} ${round}`} transform="rotate(-90 23 23)" /> : null}
        <Path d={star} fill={ink} stroke={ink} strokeWidth={2} strokeLinejoin="round" />
      </Svg>
    </Box>
  );
}

export function Battery({ level }: { level: number }) {
  const ink = use(Ink);
  return (
    <Box>
      <Svg width={miniSize} height={miniSize}>
        <Rect x={2} y={12} width={38} height={22} rx={5} fill="none" stroke={ink} strokeWidth={2.2} />
        <Rect x={41.5} y={19} width={3} height={8} rx={1.5} fill={ink} />
        {[1, 2, 3, 4].map((n) => <Rect key={n} x={-2.6 + n * 8.3} y={16} width={6.4} height={14} rx={2} fill={ink} opacity={n <= level ? 1 : faint} />)}
      </Svg>
    </Box>
  );
}

export function Hands() {
  const ink = use(Ink);
  const { hour, minute } = hands(useNow(false));
  const to = (degrees: number, r: number) => { const at = (degrees * Math.PI) / 180; return { x2: 23 + r * Math.sin(at), y2: 23 - r * Math.cos(at) }; };
  return (
    <Box>
      <Svg width={miniSize} height={miniSize}>
        <Circle cx={23} cy={23} r={20} fill="none" stroke={ink} strokeWidth={2.4} />
        <Line x1={23} y1={23} {...to(hour, 10)} stroke={ink} strokeWidth={3.2} strokeLinecap="round" />
        <Line x1={23} y1={23} {...to(minute, 15)} stroke={ink} strokeWidth={2.2} strokeLinecap="round" />
      </Svg>
    </Box>
  );
}

export const Sign = ({ name }: { name: Parameters<typeof Icon>[0]['name'] }) => <Box><Icon name={name} size={32} color={use(Ink)} /></Box>;
export const Face = ({ mood, behind }: { mood: number; behind: string }) => <Skull mood={mood} size={42} color={use(Ink)} behind={behind} />;
