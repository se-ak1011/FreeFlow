import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { T } from '@/components/ui';
import { onDay } from '@/features/calendar/entries';
import { useCalendar } from '@/features/calendar/use-calendar';
import { firstTimer, hands } from '@/features/clock/dial';
import { useClock, useNow } from '@/features/clock/store';
import { bend, onRing } from '@/features/day/rings';
import { useChildren, useKidsWaiting } from '@/features/kids/api';
import { useOnline } from '@/features/kids/watching';
import { useMoneyNow, useNextBills } from '@/features/money/current';
import { addDays, fromDay, today } from '@/lib/dates';
import { pounds, sum } from '@/lib/money';

/** What some cells show instead of a name. `size` is how wide the cell is, `mark` its own colour, and `base` what is behind it. */
interface Look { size: number; ink: string; mark: string; base: string }
const online = '#3FCB76';

/** Today, and which of the next seven days have something. */
function CalendarFace({ size, ink, mark, base }: Look) {
  const { between } = useCalendar();
  const now = today();
  const week = Array.from({ length: 7 }, (_, i) => addDays(now, i));
  const entries = between(week[0], week[6]);
  const date = fromDay(now);
  const dot = size * 0.05;
  return (
    <View style={{ width: size * 0.66, borderRadius: size * 0.12, overflow: 'hidden', borderWidth: 1.2, borderColor: mark, alignItems: 'center' }}>
      <View style={{ alignSelf: 'stretch', backgroundColor: mark, alignItems: 'center' }}>
        <T strong size={size * 0.145} color={base} allowFontScaling={false} style={{ lineHeight: size * 0.2 }}>{date.toLocaleDateString('en-GB', { weekday: 'short' })}</T>
      </View>
      <T strong size={size * 0.33} color={ink} allowFontScaling={false} style={{ lineHeight: size * 0.4 }}>{date.getDate()}</T>
      <View style={{ flexDirection: 'row', gap: dot * 0.6, paddingBottom: size * 0.055 }}>
        {week.map((d) => <View key={d} style={{ width: dot, height: dot, borderRadius: dot, backgroundColor: onDay(entries, d).length ? mark : ink, opacity: onDay(entries, d).length ? 1 : 0.2 }} />)}
      </View>
    </View>
  );
}

/** The time, and how much of it a timer still has. */
function ClockFace({ size: cell, ink, mark }: Look) {
  const timer = firstTimer(useClock().timers);
  const now = useNow(false);
  const { hour, minute } = hands(now);
  const size = cell * 0.76;
  const middle = size / 2;
  const r = middle - 1.5;
  const to = (degrees: number, from: number, end: number) => { const [[x1, y1], [x2, y2]] = [onRing(degrees, from, middle), onRing(degrees, end, middle)]; return { x1, y1, x2, y2 }; };
  const left = timer?.ends && timer.ends > now ? Math.min(359, (timer.ends - now) / 10_000) : 0;
  return (
    <Svg width={size} height={size}>
      <Circle cx={middle} cy={middle} r={r} fill="none" stroke={mark} strokeWidth={1.6} />
      {left ? <Path d={bend(minute, minute + left, r * 0.62, middle)} fill="none" stroke={mark} strokeOpacity={0.45} strokeWidth={r * 0.62} /> : null}
      {Array.from({ length: 12 }, (_, i) => <Line key={i} {...to(i * 30, r - (i % 3 ? 4 : 6), r - 2.5)} stroke={ink} strokeOpacity={i % 3 ? 0.55 : 1} strokeWidth={i % 3 ? 1 : 1.8} strokeLinecap="round" />)}
      <Line {...to(hour, 0, r * 0.5)} stroke={ink} strokeWidth={2.8} strokeLinecap="round" />
      <Line {...to(minute, 0, r * 0.76)} stroke={ink} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx={middle} cy={middle} r={2.2} fill={mark} />
    </Svg>
  );
}

const short = (amount: number) => (Math.abs(amount) >= 10_000 ? `${amount < 0 ? '-' : ''}£${Math.round(Math.abs(amount) / 1000)}k` : pounds(Math.round(amount)));
/** What there is now. The faint part of the ring is for the bills still to come. */
function MoneyFace({ size: cell, ink, mark }: Look) {
  const { current } = useMoneyNow();
  const bills = sum(useNextBills().map((b) => b.item.amount));
  const size = cell * 0.82;
  const middle = size / 2;
  const r = middle - 2.5;
  const gone = current && current > 0 ? Math.min(1, bills / current) : 0;
  const round = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={middle} cy={middle} r={r} fill="none" stroke={mark} strokeOpacity={0.24} strokeWidth={4} />
        {current && current > 0 && gone < 1 ? <Circle cx={middle} cy={middle} r={r} fill="none" stroke={mark} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${round * (1 - gone)} ${round}`} transform={`rotate(-90 ${middle} ${middle})`} /> : null}
      </Svg>
      <T strong size={current === null ? cell * 0.3 : Math.min(cell * 0.2, (size - 15) / (short(current).length * 0.57))} color={ink} numberOfLines={1} allowFontScaling={false}>{current === null ? '£' : short(current)}</T>
    </View>
  );
}

/** Who is in their space now, with a green light, and what they ask for. */
function KidsFace({ size, ink, mark, base }: Look) {
  const kids = useChildren().data ?? [];
  const here = useOnline(kids.map((k) => k.id));
  const { count } = useKidsWaiting();
  const one = size * (kids.length > 2 ? 0.28 : 0.36);
  const says = count ? `${count} request${count === 1 ? '' : 's'}` : here.length ? 'Online' : kids.length === 1 ? kids[0].name : 'Kids';
  return (
    <View accessible={false} testID={here.length ? 'online' : undefined} style={{ alignItems: 'center', gap: 2 }}>
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {kids.slice(0, 3).map((k) => (
          <View key={k.id} style={{ width: one, height: one, borderRadius: one, alignItems: 'center', justifyContent: 'center', borderWidth: 1.6, borderColor: here.includes(k.id) ? online : mark }}>
            <T strong size={one * 0.5} color={ink} allowFontScaling={false} style={{ lineHeight: one * 0.72 }}>{k.name.slice(0, 1).toUpperCase()}</T>
            {here.includes(k.id) ? <View style={{ position: 'absolute', right: -3, bottom: -3, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: base, backgroundColor: online }} /> : null}
          </View>
        ))}
      </View>
      <T strong size={size * 0.17} color={ink} numberOfLines={1} allowFontScaling={false} style={{ maxWidth: size * 0.9, lineHeight: size * 0.23 }}>{says}</T>
    </View>
  );
}

export const faceOf: Partial<Record<string, (props: Look) => React.ReactNode>> = { calendar: CalendarFace, clock: ClockFace, money: MoneyFace, kids: KidsFace };
