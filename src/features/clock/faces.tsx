import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useColors, useLook } from '@/components/look';
import { T } from '@/components/ui';
import type { Shine } from '@/theme';
import { clockTime, countdown } from './clock';
import { cuckoos, hands, slice, type ClockLook } from './dial';

/** What a clock shows: the time, or how much of a timer is left. */
export interface Shown { now: number; timer?: { left: number; /** Of the dial. */ share: number; /** Of the timer itself. */ part: number; paused: boolean } | null }
export interface Paints { strong: string; soft: string; fill: string; solid: Shine }

/** A clock with hands. What is still to go starts at the long hand, and the round grip can be pulled. */
export function HandsDrawing({ size, paint, now, ahead, faded }: { size: number; paint: Paints; now: number; /** Minutes. */ ahead: number; faded?: boolean }) {
  const at = hands(now).minute;
  const end = at + ahead * 6;
  const plate = usePlate();
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, opacity: faded ? 0.55 : 1 }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <DialParts paint={paint} now={now} share={Math.min(1, ahead / 60)} from={at} {...plate} />
        <G transform={`rotate(${end} 50 50)`}>
          {ahead > 0 ? <Line x1={50} y1={50} x2={50} y2={18} stroke={paint.strong} strokeWidth={3} strokeLinecap="round" /> : null}
          <Circle cx={50} cy={14} r={6.5} fill={paint.strong} stroke={plate.plate} strokeWidth={2} />
        </G>
      </Svg>
    </View>
  );
}

export function ClockDrawing({ look, size, paint, ...shown }: Shown & { look: ClockLook; size: number; paint: Paints }) {
  const Face = { analog: Analog, digital: Digital, sand: Sand, cuckoo: Cuckoo }[look];
  return <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', opacity: shown.timer?.paused ? 0.55 : 1 }}><Face size={size} paint={paint} {...shown} /></View>;
}
type FaceProps = Shown & { size: number; paint: Paints };

/** The dial itself, in a box of 100. `minutes`: numbers for setting a timer. */
export function DialParts({ paint, now, share = 0, from = 0, minutes, plate, ink, rim = true }: { paint: Paints; now?: number; share?: number; /** Where the slice starts, in degrees. */ from?: number; minutes?: boolean; plate: string; ink: string; rim?: boolean }) {
  const at = now === undefined ? null : hands(now);
  const { lettering } = useLook();
  return (
    <>
      <Circle cx={50} cy={50} r={48} fill={plate} stroke={rim ? paint.strong : 'none'} strokeWidth={3} />
      {share > 0 ? <Path d={slice(share, 50, 43)} fill={paint.fill} transform={`rotate(${from} 50 50)`} /> : null}
      {Array.from({ length: 12 }, (_, i) => <Line key={i} x1={50} y1={minutes ? 5 : 7} x2={50} y2={i % 3 ? (minutes ? 8 : 10) : minutes ? 9 : 13} stroke={ink} strokeWidth={i % 3 ? 1.2 : 2.2} strokeLinecap="round" transform={`rotate(${i * 30} 50 50)`} />)}
      {minutes ? Array.from({ length: 12 }, (_, i) => {
        const [n, a] = [(i + 1) * 5, ((i + 1) * Math.PI) / 6];
        return <SvgText key={n} x={50 + 35 * Math.sin(a)} y={50 - 35 * Math.cos(a) + 2.6} fontSize={7.5} fontFamily={lettering.strong} fill={share >= n / 60 - 0.001 ? '#FFFFFF' : ink} textAnchor="middle">{n}</SvgText>;
      }) : null}
      {at ? (
        <G opacity={share > 0 ? 0.45 : 1}>
          <Line x1={50} y1={53} x2={50} y2={27} stroke={ink} strokeWidth={5} strokeLinecap="round" transform={`rotate(${at.hour} 50 50)`} />
          <Line x1={50} y1={55} x2={50} y2={15} stroke={ink} strokeWidth={3} strokeLinecap="round" transform={`rotate(${at.minute} 50 50)`} />
          <Circle cx={50} cy={50} r={3.6} fill={paint.strong} />
        </G>
      ) : null}
    </>
  );
}
function usePlate() {
  const { mode } = useLook();
  const colors = useColors();
  return { plate: mode === 'dark' ? '#0C0914' : '#FFFFFF', ink: colors.ink };
}

function Analog({ size, paint, now, timer }: FaceProps) {
  return <Svg width={size} height={size} viewBox="0 0 100 100"><DialParts paint={paint} now={now} share={timer?.share} {...usePlate()} /></Svg>;
}

function Digital({ size, paint, now, timer }: FaceProps) {
  const { plate } = usePlate();
  const text = timer ? countdown(timer.left) : clockTime(now);
  return (
    <View style={{ width: size, height: size * 0.62, borderRadius: size * 0.12, borderWidth: 3, borderColor: paint.strong, backgroundColor: plate, alignItems: 'center', justifyContent: 'center', gap: size * 0.05 }}>
      <T strong allowFontScaling={false} size={size * (text.length > 5 ? 0.2 : 0.29)} color={paint.strong} style={{ fontVariant: ['tabular-nums'] }}>{text}</T>
      <View style={{ width: size * 0.72, height: size * 0.055, borderRadius: 9, backgroundColor: paint.soft, overflow: 'hidden' }}>
        {/* Without a timer: how far the hour is. */}
        <View style={{ height: '100%', width: `${100 * (timer ? timer.part : new Date(now).getMinutes() / 60)}%`, backgroundColor: paint.fill }} />
      </View>
    </View>
  );
}

const sand = '#F2C46B';
/** Without a timer the hour runs through it. */
function Sand({ size, paint, now, timer }: FaceProps) {
  const { plate } = usePlate();
  const d = new Date(now);
  const part = timer ? timer.part : 1 - (d.getMinutes() * 60 + d.getSeconds()) / 3600;
  // The glass narrows, so equal amounts of sand are not equal heights.
  const [above, below] = [30 * Math.sqrt(Math.max(0, part)), 30 * (1 - Math.sqrt(Math.max(0, part)))];
  const wide = (h: number) => 4 + (h / 30) * 21;
  const falls = part > 0 && !timer?.paused;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M23 13h54v8c0 14-20 20-22 29 2 9 22 15 22 29v8H23v-8c0-14 20-20 22-29-2-9-22-15-22-29Z" fill={plate} stroke={paint.strong} strokeWidth={2.5} />
      {part > 0 ? <Path d={`M${50 - wide(above)} ${48 - above}h${2 * wide(above)}L52 48h-4Z`} fill={sand} /> : null}
      {falls ? <Line x1={50} y1={47} x2={50} y2={85} stroke={sand} strokeWidth={1.8} /> : null}
      {below > 0.4 ? <Path d={`M26 86c0-${(below * 0.5).toFixed(1)} 14-${below.toFixed(1)} 24-${below.toFixed(1)}s24 ${(below * 0.5).toFixed(1)} 24 ${below.toFixed(1)}Z`} fill={sand} /> : null}
      <Rect x={17} y={5} width={66} height={9} rx={4} fill={paint.fill} stroke={paint.strong} strokeWidth={1.5} />
      <Rect x={17} y={86} width={66} height={9} rx={4} fill={paint.fill} stroke={paint.strong} strokeWidth={1.5} />
    </Svg>
  );
}

function Cuckoo({ size, paint, now, timer }: FaceProps) {
  const plate = usePlate();
  const out = timer ? timer.left === 0 : cuckoos(now);
  const swing = useSharedValue(-1);
  const still = Boolean(timer?.paused);
  useEffect(() => {
    if (still) { swing.set(withTiming(0)); return; }
    swing.set(-1);
    swing.set(withRepeat(withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [still, swing]);
  const moving = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * 14}deg` }] }));
  const unit = size / 100;
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[{ position: 'absolute', left: 43 * unit, top: 70 * unit, width: 14 * unit, height: 29 * unit, transformOrigin: 'top' }, moving]}>
        <Svg width={14 * unit} height={29 * unit} viewBox="0 0 14 29"><Line x1={7} y1={0} x2={7} y2={21} stroke="#C79A5B" strokeWidth={1.6} /><Circle cx={7} cy={22} r={6} fill="#E7B84E" stroke="#8A5A2B" strokeWidth={1} /></Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Path d="M20 34h60v42H20Z" fill="#8A5A2B" />
        <Path d="M20 48h60M20 62h60" stroke="#744A22" strokeWidth={1.2} />
        <Path d="M50 3L92 37l-6 5L50 14 14 42l-6-5Z" fill={paint.fill} stroke={paint.strong} strokeWidth={1.2} />
        <Path d="M50 13l30 24v2H20v-2Z" fill="#A9764A" />
        <Path d="M42 34v-7a8 8 0 0 1 16 0v7Z" fill="#2A1A0E" />
        {out ? (
          <G>
            <Circle cx={50} cy={27} r={7} fill="#FFD75E" /><Path d="M41 26l-6 2 6 3Z" fill="#F08A2C" /><Circle cx={47} cy={25} r={1.3} fill="#1A1129" /><Path d="M52 28c5-2 8 0 8 5-4 2-8 0-8-5Z" fill="#F2B93B" />
          </G>
        ) : <Path d="M42 34v-7a8 8 0 0 1 16 0v7Z" fill="#C79A5B" stroke="#5C3A1C" strokeWidth={1} />}
        <Path d="M16 40c-7 0-9 6-6 11 6-1 9-5 6-11ZM84 40c7 0 9 6 6 11-6-1-9-5-6-11Z" fill="#4FA34A" />
        <G transform="translate(30 36) scale(0.4)"><DialParts paint={paint} now={now} share={timer?.share} {...plate} /></G>
      </Svg>
    </View>
  );
}
