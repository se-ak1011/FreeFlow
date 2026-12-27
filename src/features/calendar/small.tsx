import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Hint } from '@/components/board';
import { Button, T, useAccent, useLook } from '@/components/ui';
import { addDays, addMonths, dayLabel, monthGrid, monthLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { onDay } from './entries';
import { useCalendar } from './use-calendar';
import { EntryRow } from './views';

const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** This month on Home itself: every day with the colours of what is on it. Tap a day to see what that is. */
export function SmallCalendar() {
  const { between, open, add, sheets, colorOf } = useSmall();
  const colors = useColors();
  const accent = useAccent();
  const { mode } = useLook();
  const now = today();
  const month = now.slice(0, 7);
  const [day, setDay] = useState<string | null>(null);
  const entries = between(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1));
  const list = day ? onDay(entries, day) : [];
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel={monthLabel(month)}>
        {weekdays.map((d, i) => <T key={i} kind="small" size={12} style={styles.weekday}>{d}</T>)}
      </View>
      {monthGrid(month).map((week, i) => (
        <View key={i} style={styles.row}>
          {week.map((d, j) => {
            if (!d) return <View key={j} style={{ flex: 1 }} />;
            const on = onDay(entries, d);
            return (
              <Press key={j} accessibilityRole="button" accessibilityLabel={`${dayLabel(d)}, ${on.length} planned`} accessibilityState={{ selected: d === day }} onPress={() => { tick(); setDay(d === day ? null : d); }}
                style={[styles.day, d === day && { backgroundColor: mode === 'dark' ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.08)' }]}>
                <View style={[styles.number, d === now && accent.solid]}><T kind="small" size={13.5} strong={d === now} color={d === now ? '#FFFFFF' : d < now ? colors.muted : colors.ink}>{Number(d.slice(8))}</T></View>
                <View style={styles.dots}>{[...new Set(on.map(colorOf))].slice(0, 3).map((c) => <View key={c} style={[styles.dot, { backgroundColor: c }]} />)}</View>
              </Press>
            );
          })}
        </View>
      ))}
      {day ? (
        <View>
          <T kind="label">{dayLabel(day)}</T>
          {list.slice(0, 4).map((e) => <EntryRow key={e.key} entry={e} onOpen={open} />)}
          {list.length > 4 ? <Hint>{`And ${list.length - 4} more.`}</Hint> : list.length ? null : <Hint>Nothing planned.</Hint>}
          <Button small kind="plain" icon="plus" label="Add something here" onPress={() => add(day)} />
        </View>
      ) : null}
      {sheets}
    </View>
  );
}

function useSmall() {
  const { accents } = useLook();
  const calendar = useCalendar();
  type Entry = ReturnType<typeof calendar.between>[number];
  // Something without a tag has the colour of the calendar itself.
  return { ...calendar, colorOf: (e: Entry) => (e.source.kind === 'event' && !e.tag ? accents.calendar.strong : e.color) };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  day: { flex: 1, alignItems: 'center', minHeight: 36, borderRadius: 10, paddingTop: 2 },
  number: { minWidth: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 2.5, height: 6, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
