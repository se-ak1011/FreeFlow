import type { Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BoardCard, Few, Hint } from '@/components/board';
import { Segments } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, IconButton, T, useAccent, useLook } from '@/components/ui';
import { useSettings } from '@/features/account/session';
import { addDays, addMonths, dayLabel, fromDay, monthLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { radius } from '@/theme';
import { onDay } from './entries';
import { pictureOf } from './picture';
import { Pictures } from './pictures';
import { useCalendar, useSeen, type CalendarOf } from './use-calendar';
import { EntryRow, MonthView } from './views';

const spans = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'pictures', label: 'Pictures' }] as const;

/** The next seven days, a month, or two weeks as a picture. The whole calendar has a tab of its own. */
export function WeekCard({ menu, onPage }: { /** In the menu of the family, where it starts with the month. */ menu?: boolean; onPage?: () => void }) {
  const [year, setYear] = useState<string>();
  return <Week calendar={useCalendar(year)} href="/calendar" of="calendar" menu={menu} onPage={onPage} onYear={setYear} />;
}

export function Week({ calendar: whole, href, of, menu, onPage, onYear }: {
  calendar: CalendarOf; href: Href; /** Where someone's choice of week or month is kept. */ of: 'calendar' | 'work'; menu?: boolean; onPage?: () => void;
  /** For a calendar that has one year at a time. */ onYear?: (year?: string) => void;
}) {
  const colors = useColors();
  const accent = useAccent();
  const { mode } = useLook();
  const { settings, change } = useSettings();
  const now = today();
  const calendar = useSeen(whole);
  const { between, open, add, sheets, events } = calendar;
  const [chosen, setDay] = useState<string | null>(null);
  const span = (menu ? settings.style.calendar?.menu ?? 'month' : settings.style[of]?.card) ?? 'week';
  const days = Array.from({ length: 7 }, (_, i) => addDays(now, i));
  const day = chosen && (span !== 'week' || days.includes(chosen)) ? chosen : now;
  const month = day.slice(0, 7);
  const go = (to: string | null) => { tick(); setDay(to); onYear?.(to?.slice(0, 4)); };
  const turn = (step: -1 | 1) => { const next = addMonths(month, step); go(next === now.slice(0, 7) ? now : `${next}-01`); };
  const entries = span === 'pictures' ? [] : span === 'week' ? between(days[0], days[6]) : between(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1));
  const list = onDay(entries, day);
  return (
    <BoardCard title="Calendar" icon="calendar" tone="periwinkle" href={href} onOpen={onPage} addLabel="New event" onAdd={calendar.fixed ? undefined : () => add(day)}>
      <Segments name="How much to see" options={spans} value={span} onChange={(value) => { go(null); void change({ style: { ...settings.style, [of]: { ...settings.style[of], [menu ? 'menu' : 'card']: value } } }); }} />
      {calendar.who ? <Segments name="Whose calendar" {...calendar.who} /> : null}
      {span === 'pictures' ? (
        <Pictures calendar={calendar} picture={pictureOf(settings.style[of]?.picture)} day={day} onDay={(d) => { setDay(d); onYear?.(d.slice(0, 4)); }}
          onPicture={(picture) => void change({ style: { ...settings.style, [of]: { ...settings.style[of], picture } } })} />
      ) : span === 'week' ? (
        <View style={{ flexDirection: 'row' }}>
          {days.map((d) => {
            const on = d === day;
            return (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${dayLabel(d)}, ${onDay(entries, d).length} planned`} accessibilityState={{ selected: on }} onPress={() => setDay(d)}
                style={[styles.day, on && accent.solid]}>
                <T kind="small" size={11} color={on ? accent.on : colors.muted}>{fromDay(d).toLocaleDateString('en-GB', { weekday: 'short' })}</T>
                <T kind="label" color={on ? accent.on : colors.ink}>{Number(d.slice(8))}</T>
                <View style={styles.dots}>{onDay(entries, d).slice(0, 3).map((e) => <View key={e.key} style={[styles.dot, { backgroundColor: e.color }, on && styles.ringed]} />)}</View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View>
          <View style={styles.head}>
            <IconButton name="chevron-left" label="Previous month" onPress={() => turn(-1)} />
            <T kind="heading" size={17} style={{ flex: 1, textAlign: 'center' }}>{monthLabel(month)}</T>
            <IconButton name="chevron-right" label="Next month" onPress={() => turn(1)} />
          </View>
          <MonthView month={month} selected={day} entries={entries} onSelect={go} chosen={mode === 'dark' ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.08)'} />
          {month === now.slice(0, 7) ? null : <Button small kind="plain" label="Back to today" onPress={() => go(null)} />}
          <T kind="label">{dayLabel(day)}</T>
        </View>
      )}
      {span === 'pictures' ? null : <View>
        <Few key={day} items={list} max={3}>{(e) => <EntryRow key={e.key} entry={e} onOpen={open} />}</Few>
        {list.length ? null : <Hint>{events.isPending ? 'Loading…' : day === now && span === 'week' ? 'Nothing planned today.' : 'Nothing planned.'}</Hint>}
      </View>}
      {sheets}
    </BoardCard>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  day: { flex: 1, alignItems: 'center', paddingVertical: 5, borderRadius: radius.s },
  dots: { flexDirection: 'row', gap: 2, height: 9, alignItems: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  ringed: { borderWidth: 1, borderColor: '#FFFFFF', width: 8, height: 8 },
});
