import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Icon, T, type IconName } from '@/components/ui';
import { firstTimer, hands } from '@/features/clock/dial';
import { useClock, useNow } from '@/features/clock/store';
import { bend, onRing } from '@/features/day/rings';
import { useChildren } from '@/features/kids/api';
import { useOnline } from '@/features/kids/watching';
import { useMoneyOpen } from '@/features/locked/money';
import { useMoneyNow, useNextBills } from '@/features/money/current';
import { fromDay, today } from '@/lib/dates';
import { sum } from '@/lib/money';
import type { Accent } from '@/theme';

const online = '#4DBA7C';

/** The time, and how much of it a timer still has. */
export function ClockFace({ size, color, ink }: { size: number; color: string; ink: string }) {
  const timer = firstTimer(useClock().timers);
  const now = useNow(false);
  const { hour, minute } = hands(now);
  const middle = size / 2;
  const r = middle - 1;
  const small = size < 40;
  const to = (degrees: number, from: number, end: number) => { const [[x1, y1], [x2, y2]] = [onRing(degrees, from, middle), onRing(degrees, end, middle)]; return { x1, y1, x2, y2 }; };
  const left = timer?.ends && timer.ends > now ? Math.min(359, (timer.ends - now) / 10_000) : 0;
  return (
    <Svg width={size} height={size}>
      <Circle cx={middle} cy={middle} r={r} fill="none" stroke={color} strokeWidth={small ? 1.6 : 1.4} />
      {left ? <Path d={bend(minute, minute + left, r * 0.62, middle)} fill="none" stroke={color} strokeOpacity={0.45} strokeWidth={r * 0.62} /> : null}
      {small ? null : Array.from({ length: 12 }, (_, i) => <Line key={i} {...to(i * 30, r - (i % 3 ? 5 : 7), r - 3.5)} stroke={ink} strokeOpacity={i % 3 ? 0.4 : 0.9} strokeWidth={i % 3 ? 1 : 1.6} strokeLinecap="round" />)}
      <Line {...to(hour, 0, r * 0.48)} stroke={small ? color : ink} strokeWidth={small ? 1.8 : 2.4} strokeLinecap="round" />
      <Line {...to(minute, 0, r * 0.72)} stroke={small ? color : ink} strokeWidth={small ? 1.5 : 1.6} strokeLinecap="round" />
    </Svg>
  );
}

/** What there is now. The faint part is for the bills still to come. */
export function MoneyRing({ size, accent, width }: { size: number; accent: Pick<Accent, 'fill'>; width: number }) {
  const now = useMoneyNow().current;
  // How full it is says something too.
  const current = useMoneyOpen() ? now : null;
  const bills = sum(useNextBills().map((b) => b.item.amount));
  const middle = size / 2;
  const r = middle - width / 2;
  const gone = current && current > 0 ? Math.min(1, bills / current) : 0;
  const round = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size} style={size > 40 ? StyleSheet.absoluteFill : undefined}>
      <Circle cx={middle} cy={middle} r={r} fill="none" stroke={accent.fill} strokeOpacity={0.22} strokeWidth={width} />
      {current && current > 0 && gone < 1 ? <Circle cx={middle} cy={middle} r={r} fill="none" stroke={accent.fill} strokeWidth={width} strokeDasharray={`${round * (1 - gone)} ${round}`} transform={`rotate(-90 ${middle} ${middle})`} /> : null}
    </Svg>
  );
}

/** The sign of a space. Where the thing itself can be shown, such as the date, that is what it is. */
export function Sign({ id, icon, accent, ink, size = 20 }: { id: string; icon: IconName; accent: Accent; ink: string; size?: number }) {
  if (id === 'calendar') return <T size={size * 1.18} color={accent.strong} allowFontScaling={false} style={{ height: size, lineHeight: size * 1.12 }}>{fromDay(today()).getDate()}</T>;
  if (id === 'clock') return <ClockFace size={size} color={accent.strong} ink={ink} />;
  if (id === 'money') return <MoneyRing size={size} width={size * 0.17} accent={accent} />;
  if (id === 'kids') return <KidsSign size={size} icon={icon} accent={accent} />;
  return <Icon name={icon} size={size} color={accent.strong} />;
}

/** With a green light while one of them is in their space. */
function KidsSign({ size, icon, accent }: { size: number; icon: IconName; accent: Accent }) {
  const here = useOnline((useChildren().data ?? []).map((k) => k.id));
  return (
    <View testID={here.length ? 'online' : undefined}>
      <Icon name={icon} size={size} color={accent.strong} />
      {here.length ? <View style={{ position: 'absolute', right: -3, top: -2, width: 9, height: 9, borderRadius: 5, backgroundColor: online }} /> : null}
    </View>
  );
}
