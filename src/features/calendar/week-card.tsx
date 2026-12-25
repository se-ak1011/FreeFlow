import type { Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BoardCard, Few, Hint } from '@/components/board';
import { useColors } from '@/components/look';
import { T, useAccent } from '@/components/ui';
import { addDays, dayLabel, fromDay, today } from '@/lib/dates';
import { radius } from '@/theme';
import { onDay } from './entries';
import { useCalendar, type CalendarOf } from './use-calendar';
import { EntryRow } from './views';

/** The next seven days at a glance. The whole calendar has a tab of its own. */
export const WeekCard = () => <Week calendar={useCalendar()} href="/calendar" />;

export function Week({ calendar, href }: { calendar: CalendarOf; href: Href }) {
  const colors = useColors();
  const accent = useAccent();
  const now = today();
  const { between, open, add, sheets } = calendar;
  const [chosen, setDay] = useState<string | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(now, i));
  const day = chosen && days.includes(chosen) ? chosen : now;
  const entries = between(days[0], days[6]);
  const list = onDay(entries, day);
  return (
    <BoardCard title="Calendar" icon="calendar" tone="periwinkle" href={href} addLabel="New event" onAdd={() => add(day)}>
      <View style={{ flexDirection: 'row' }}>
        {days.map((d) => {
          const on = d === day;
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${dayLabel(d)}, ${onDay(entries, d).length} planned`} accessibilityState={{ selected: on }} onPress={() => setDay(d)}
              style={[styles.day, on && accent.solid]}>
              <T kind="small" size={11} color={on ? '#FFFFFF' : colors.muted}>{fromDay(d).toLocaleDateString('en-GB', { weekday: 'short' })}</T>
              <T kind="label" color={on ? '#FFFFFF' : colors.ink}>{Number(d.slice(8))}</T>
              <View style={styles.dots}>{onDay(entries, d).slice(0, 3).map((e) => <View key={e.key} style={[styles.dot, { backgroundColor: e.color }, on && styles.ringed]} />)}</View>
            </Pressable>
          );
        })}
      </View>
      <View>
        <Few key={day} items={list} max={3}>{(e) => <EntryRow key={e.key} entry={e} onOpen={open} />}</Few>
        {list.length ? null : <Hint>{day === now ? 'Nothing planned today.' : 'Nothing planned.'}</Hint>}
      </View>
      {sheets}
    </BoardCard>
  );
}

const styles = StyleSheet.create({
  day: { flex: 1, alignItems: 'center', paddingVertical: 5, borderRadius: radius.s },
  dots: { flexDirection: 'row', gap: 2, height: 9, alignItems: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  ringed: { borderWidth: 1, borderColor: '#FFFFFF', width: 8, height: 8 },
});
