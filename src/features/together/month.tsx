import { View } from 'react-native';
import { Press } from '@/components/motion';
import { T } from '@/components/ui';
import { weekOf, type Entry } from '@/features/calendar/entries';
import { fromDay, monthGrid, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import type { Tones } from './colours';

/** Small dots for what is on a day, in the colour of whose it is. */
function Dots({ of, colorOf, height = 7 }: { of: Entry[]; colorOf: (e: Entry) => string; height?: number }) {
  return <View style={{ flexDirection: 'row', gap: 2.5, height, alignItems: 'center', justifyContent: 'center' }}>{of.slice(0, 4).map((e) => <View key={e.key} style={{ width: 4.5, height: 4.5, borderRadius: 2.5, backgroundColor: colorOf(e) }} />)}</View>;
}
interface Days { day: string; on: (day: string) => Entry[]; colorOf: (e: Entry) => string; tones: Tones; onDay: (day: string) => void }
const says = (day: string, list: Entry[]) => `${fromDay(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}${list.length ? `: ${list.map((e) => e.title).join(', ')}` : ''}`;

/** The week of the day someone looks at. */
export function Week({ day, on, colorOf, tones, onDay }: Days) {
  return (
    <View testID="week" style={{ flexDirection: 'row', height: 54 }}>
      {weekOf(day).map((d) => {
        const list = on(d);
        const color = d === today() ? tones.line : d === day ? tones.ink : tones.muted;
        return (
          <Press key={d} accessibilityRole="button" accessibilityLabel={says(d, list)} accessibilityState={{ selected: d === day }} onPress={() => { tick(); onDay(d); }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1.5, borderColor: d === day ? tones.line : 'transparent' }}>
            <T size={11.5} color={color} allowFontScaling={false}>{fromDay(d).toLocaleDateString('en-GB', { weekday: 'short' })}</T>
            <T strong size={16} color={color} allowFontScaling={false} style={{ lineHeight: 20 }}>{fromDay(d).getDate()}</T>
            <Dots of={list} colorOf={colorOf} />
          </Press>
        );
      })}
    </View>
  );
}

/** A month to look ahead in. Tap a day and the clock goes there. */
export function Month({ month, day, on, colorOf, tones, onDay, height }: Days & { month: string; height: number }) {
  const weeks = monthGrid(month);
  const tall = Math.min(96, (height - 30) / weeks.length);
  return (
    <View testID="month" style={{ height }}>
      <View style={{ flexDirection: 'row', height: 26 }}>{weekOf(`${month}-01`).map((d) => <T key={d} size={12} color={tones.muted} allowFontScaling={false} style={{ flex: 1, textAlign: 'center' }}>{fromDay(d).toLocaleDateString('en-GB', { weekday: 'short' })}</T>)}</View>
      {weeks.map((w, i) => (
        <View key={i} style={{ flexDirection: 'row', height: tall }}>
          {w.map((d, n) => {
            if (!d) return <View key={n} style={{ flex: 1 }} />;
            const list = on(d);
            const event = list.find((e) => e.source.kind === 'event' || e.source.kind === 'birthday');
            return (
              <Press key={d} accessibilityRole="button" accessibilityLabel={says(d, list)} accessibilityState={{ selected: d === day }} onPress={() => { tick(); onDay(d); }} style={{ flex: 1, alignItems: 'center', paddingTop: 3, borderTopWidth: 1, borderColor: d === day ? tones.line : tones.faint }}>
                <T strong size={16} color={d === today() ? tones.line : tones.ink} allowFontScaling={false} style={{ lineHeight: 20 }}>{fromDay(d).getDate()}</T>
                {event && tall > 50 ? <T size={10.5} color={colorOf(event)} numberOfLines={1} allowFontScaling={false} style={{ lineHeight: 14, paddingHorizontal: 1 }}>{event.title}</T> : null}
                <Dots of={list} colorOf={colorOf} />
              </Press>
            );
          })}
        </View>
      ))}
    </View>
  );
}
