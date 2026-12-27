import { Pressable, View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { UrgencyDot } from '@/components/badge';
import { themed, useColors } from '@/components/look';
import { Checkbox, Icon, T, useAccent, type IconName } from '@/components/ui';
import { todoUrgency } from '@/features/business/limits';
import { useTickTodo } from '@/features/business/todos';
import { useOwnerOf } from '@/features/business/whose';
import { setReminderDone } from '@/features/home/api';
import { useFinishTask } from '@/features/home/finish';
import { useAction } from '@/lib/data';
import { dayLabel, fromDay, monthGrid, monthLabel, today } from '@/lib/dates';
import { pounds } from '@/lib/money';
import { radius, space } from '@/theme';
import { DirectionsButton } from './directions';
import { lanes, onDay, spanLabel, weekOf, type Entry } from './entries';

const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const barsShown = 3;
const inWords = (list: Entry[]) => (list.length ? `: ${list.map((e) => e.title).join(', ')}` : '');

/** One thing on a day, with its colour in front. */
export function EntryRow({ entry, onOpen }: { entry: Entry; onOpen: (entry: Entry) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { act } = useAction();
  const { source } = entry;
  const detail = source.kind === 'money' ? `${source.item.direction === 'in' ? '+' : '-'}${pounds(source.item.amount)}`
    : source.kind === 'event' ? [entry.time, spanLabel(entry), entry.tag?.name].filter(Boolean).join(', ') : source.kind === 'todo' ? entry.tag?.name ?? '' : source.kind === 'birthday' && source.turns ? `Turns ${source.turns}` : '';
  const place = source.kind === 'event' ? source.event.place : '';
  const icon: IconName | null = source.kind === 'money' ? 'credit-card' : source.kind === 'event' && source.event.repeats !== 'once' ? 'repeat' : source.kind === 'reminder' ? 'bell' : source.kind === 'birthday' ? 'gift' : null;
  const finishTask = useFinishTask();
  const tickTodo = useTickTodo();
  const ownerOf = useOwnerOf();
  const finish = source.kind === 'task' ? () => finishTask(source.task) : source.kind === 'reminder' ? () => act(() => setReminderDone(source.note.id, true)) : source.kind === 'todo' && !ownerOf(source.todo.business_id) ? () => tickTodo(source.todo.id, true) : null;
  return (
    <View style={styles.entry}>
      <View style={[styles.stripe, { backgroundColor: entry.color }]} />
      {finish ? <Checkbox small asks={source.kind === 'task'} checked={false} label={`Finish ${entry.title}`} onPress={finish} /> : null}
      <Pressable accessibilityRole="button" onPress={() => onOpen(entry)} style={({ pressed }) => [styles.entryText, pressed && { opacity: 0.6 }]}>
        <View style={{ flex: 1 }}>
          <T kind="small" color={colors.ink} numberOfLines={2}>{entry.title}</T>
          {detail ? <T kind="small" size={12} numberOfLines={1}>{detail}</T> : null}
        </View>
        {icon ? <Icon name={icon} size={13} color={colors.muted} /> : null}
        {source.kind === 'todo' ? <UrgencyDot value={todoUrgency(source.todo)} /> : null}
        {place ? <DirectionsButton place={place} /> : null}
        {entry.person ? <Avatar id={entry.person} size={22} /> : null}
      </Pressable>
    </View>
  );
}

/** Seven days under each other, each with everything on it. */
export function WeekView({ day, entries, onAdd, onOpen }: { day: string; entries: Entry[]; onAdd?: (day: string) => void; onOpen: (entry: Entry) => void }) {
  const styles = useStyles();
  const accent = useAccent();
  const now = today();
  return (
    <View>
      {weekOf(day).map((d, i) => {
        const list = onDay(entries, d);
        const isToday = d === now;
        return (
          <View key={d} style={[styles.weekRow, i > 0 && styles.rule]}>
            <Pressable accessibilityRole="button" disabled={!onAdd} accessibilityLabel={onAdd ? `Add on ${dayLabel(d)}` : dayLabel(d)} onPress={() => onAdd?.(d)} style={styles.weekDay}>
              <T kind="small" size={12} color={isToday ? accent.strong : undefined}>{fromDay(d).toLocaleDateString('en-GB', { weekday: 'short' })}</T>
              <View style={[styles.number, isToday && accent.solid]}><T kind="label" color={isToday ? '#FFFFFF' : undefined}>{Number(d.slice(8))}</T></View>
            </Pressable>
            <View style={styles.weekList}>
              {list.map((e) => <EntryRow key={e.key} entry={e} onOpen={onOpen} />)}
              {list.length || !onAdd ? null : <Pressable accessibilityRole="button" accessibilityLabel={`${dayLabel(d)} is free: add something`} onPress={() => onAdd(d)} style={{ flex: 1, minHeight: 40 }} />}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function MonthView({ month, selected, entries, onSelect, chosen }: {
  month: string; selected: string; entries: Entry[]; onSelect: (day: string) => void; /** Behind the selected day, on a card that has a colour itself. */ chosen?: string;
}) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const now = today();
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>{weekdays.map((d) => <T key={d} kind="small" size={12} style={styles.weekday}>{d}</T>)}</View>
      {monthGrid(month).map((week, i) => {
        const rows = lanes(entries, week);
        return (
          <View key={i} style={[styles.monthRow, styles.rule]}>
            {week.map((d, j) => {
              if (!d) return <View key={j} style={{ flex: 1 }} />;
              const on = d === selected;
              const more = rows.slice(barsShown).filter((row) => row[j]).length;
              return (
                <Pressable key={j} accessibilityRole="button" accessibilityLabel={`${dayLabel(d)}${inWords(onDay(entries, d))}`} accessibilityState={{ selected: on }} onPress={() => onSelect(d)}
                  style={[styles.monthDay, on && { backgroundColor: chosen ?? accent.soft }]}>
                  <View style={[styles.smallNumber, d === now && accent.solid]}><T kind="small" size={13} strong={on || d === now} color={d === now ? '#FFFFFF' : colors.ink}>{Number(d.slice(8))}</T></View>
                  {rows.slice(0, barsShown).map((row, k) => {
                    const e = row[j];
                    const starts = e && (e.from === d || j === 0 || d.endsWith('-01'));
                    const ends = e && (e.to === d || j === 6 || !week[j + 1]);
                    return <View key={k} style={[styles.bar, e && { backgroundColor: e.color }, starts && styles.barStart, ends && styles.barEnd]} />;
                  })}
                  {more ? <T kind="small" size={10} allowFontScaling={false} style={{ textAlign: 'center' }}>+{more}</T> : null}
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

/** Twelve small months. Each day with something on it has its colour. */
export function YearView({ year, entries, onMonth }: { year: string; entries: Entry[]; onMonth: (month: string) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const now = today();
  const byDay = new Map<string, string>();
  // The first one on a day gives the colour, but something longer wins, so that trips stay whole.
  for (const e of [...entries].sort((a, b) => Number(b.to > b.from) - Number(a.to > a.from))) {
    for (const d of daysOf(e, year)) if (!byDay.has(d)) byDay.set(d, e.color);
  }
  return (
    <View style={styles.year}>
      {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map((month) => {
        const count = entries.filter((e) => e.from.slice(0, 7) <= month && e.to.slice(0, 7) >= month).length;
        return (
          <Pressable key={month} accessibilityRole="button" accessibilityLabel={`${monthLabel(month)}: ${count} planned`} onPress={() => onMonth(month)}
            style={({ pressed }) => [styles.yearMonth, month === now.slice(0, 7) && { backgroundColor: accent.soft }, pressed && { opacity: 0.6 }]}>
            <T kind="small" size={13} strong color={accent.strong}>{fromDay(`${month}-01`).toLocaleDateString('en-GB', { month: 'short' })}</T>
            {monthGrid(month).map((week, i) => (
              <View key={i} style={{ flexDirection: 'row' }}>
                {week.map((d, j) => (
                  <View key={j} style={styles.yearDay}>
                    {d ? <View style={[styles.yearDot, { backgroundColor: byDay.get(d) ?? colors.line }, !byDay.has(d) && styles.yearFree, d === now && { borderWidth: 1.5, borderColor: colors.ink }]} /> : null}
                  </View>
                ))}
              </View>
            ))}
          </Pressable>
        );
      })}
    </View>
  );
}

function daysOf(e: Entry, year: string): string[] {
  const days: string[] = [];
  const d = fromDay(e.from < `${year}-01-01` ? `${year}-01-01` : e.from);
  const last = e.to > `${year}-12-31` ? `${year}-12-31` : e.to;
  for (; ; d.setDate(d.getDate() + 1)) {
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (day > last) return days;
    days.push(day);
  }
}

const useStyles = themed((colors) => ({
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 40, paddingVertical: 3 },
  stripe: { width: 5, alignSelf: 'stretch', borderRadius: 3, marginVertical: 3 },
  entryText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 34 },
  rule: { borderTopWidth: 1, borderTopColor: colors.line },
  weekRow: { flexDirection: 'row', gap: space.m, paddingVertical: 6 },
  weekDay: { width: 42, alignItems: 'center' },
  weekList: { flex: 1, justifyContent: 'center' },
  number: { minWidth: 32, height: 32, borderRadius: 16, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  weekday: { flex: 1, textAlign: 'center', paddingBottom: 4 },
  monthRow: { flexDirection: 'row' },
  monthDay: { flex: 1, minHeight: 58, paddingTop: 3, paddingBottom: 5, gap: 2.5, borderRadius: radius.s },
  smallNumber: { alignSelf: 'center', minWidth: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bar: { height: 6 },
  barStart: { marginLeft: 3, borderTopLeftRadius: 3, borderBottomLeftRadius: 3 },
  barEnd: { marginRight: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  year: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s },
  yearMonth: { width: '33.33%', padding: 6, gap: 1.5, borderRadius: radius.s },
  yearDay: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  yearDot: { width: '82%', height: '82%', borderRadius: 4 },
  yearFree: { opacity: 0.55 },
}));
