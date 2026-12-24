import { useState } from 'react';
import { View } from 'react-native';
import { AccountButton } from '@/components/account-button';
import { Segments } from '@/components/forms';
import { themed } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Card, Icon, IconButton, Screen, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { fillOf, kindColors, onDay, weekLabel, weekOf } from '@/features/calendar/entries';
import { TagChip, TagsSheet } from '@/features/calendar/sheets';
import { useCalendar } from '@/features/calendar/use-calendar';
import { EntryRow, MonthView, WeekView, YearView } from '@/features/calendar/views';
import { addDays, addMonths, dayLabel, monthLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { radius, space } from '@/theme';

const views = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }] as const;

export default function Calendar() {
  const styles = useStyles();
  const { partner } = useCouple();
  const { settings, change } = useSettings();
  const accent = useAccent();
  const { mode } = useLook();
  const kinds = [{ id: 'tasks', name: 'Tasks', fill: kindColors[mode].task }, { id: 'money', name: 'Money', fill: kindColors[mode].money }];
  const [day, setDay] = useState(today());
  const [tagging, setTagging] = useState(false);
  const view = settings.style.calendar?.view ?? 'month';
  const month = day.slice(0, 7);
  const year = day.slice(0, 4);
  const { between, hidden, tags, loads, events, open, add, sheets } = useCalendar(year);
  const remember = (values: { view?: typeof view; hidden?: string[] }) => void change({ style: { ...settings.style, calendar: { ...settings.style.calendar, ...values } } });
  const toggle = (id: string) => remember({ hidden: hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden.filter((h) => tags.some((t) => t.id === h) || kinds.some((k) => k.id === h)), id] });
  /** One page further or back. In a month or year that isn't this one, it opens on the first. */
  const turn = (step: -1 | 1) => {
    tick();
    const goTo = (first: string, length: number) => setDay(today() >= first && today().slice(0, length) === first.slice(0, length) ? today() : first);
    if (view === 'week') setDay(addDays(day, 7 * step));
    else if (view === 'month') goTo(`${addMonths(month, step)}-01`, 7);
    else goTo(`${Number(year) + step}-01-01`, 4);
  };
  const week = weekOf(day);
  const atNow = view === 'week' ? week.includes(today()) : view === 'month' ? month === today().slice(0, 7) : year === today().slice(0, 4);
  const what = { week: 'week', month: 'month', year: 'year' }[view];
  const list = view === 'month' ? onDay(between(day, day), day) : [];

  return (
    <>
      <Screen root title="Calendar" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} action={<AccountButton />} loads={loads}>
        <Segments name="How much to see" options={views} value={view} onChange={(v) => remember({ view: v })} />
        <Card style={styles.card}>
          <View style={styles.head}>
            <IconButton name="chevron-left" label={`Previous ${what}`} onPress={() => turn(-1)} />
            <T kind="heading" size={19} style={{ flex: 1, textAlign: 'center' }}>{view === 'week' ? weekLabel(day) : view === 'month' ? monthLabel(month) : year}</T>
            <IconButton name="chevron-right" label={`Next ${what}`} onPress={() => turn(1)} />
          </View>
          {view === 'week' ? <WeekView day={day} entries={between(week[0], week[6])} onAdd={add} onOpen={open} />
            : view === 'month' ? <MonthView month={month} selected={day} entries={between(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1))} onSelect={(d) => { tick(); setDay(d); }} />
            : <YearView year={year} onMonth={(m) => { tick(); setDay(m === today().slice(0, 7) ? today() : `${m}-01`); remember({ view: 'month' }); }}
                // What comes back every week or month would fill the whole year.
                entries={between(`${year}-01-01`, `${year}-12-31`).filter((e) => e.source.kind === 'event' && (e.source.event.repeats === 'once' || e.source.event.repeats === 'yearly'))} />}
          {atNow ? null : <Button small kind="plain" label="Back to today" onPress={() => setDay(today())} />}
          {events.isPending ? <T kind="small" style={{ textAlign: 'center' }}>Loading {year}…</T> : null}
        </Card>
        {view === 'month' ? (
          <Card style={styles.card}>
            <View style={styles.head}>
              <T kind="heading" size={19} style={{ flex: 1 }}>{dayLabel(day)}</T>
              <Button small kind="soft" icon="plus" label="Add" onPress={() => add(day)} />
            </View>
            <View>
              {list.map((e) => <EntryRow key={e.key} entry={e} onOpen={open} />)}
              {list.length ? null : <T kind="small">Nothing planned.</T>}
            </View>
          </Card>
        ) : <Button icon="plus" kind="soft" label="Add an event" onPress={() => add(atNow ? today() : day)} />}
        <View style={{ gap: space.s }}>
          <T kind="small">{view === 'year' ? 'Events in their colours. Tap one to leave it out. Weekly and monthly ones, tasks and money are in the other views.' : 'What you see. Tap one to leave it out.'}</T>
          <View style={styles.legend}>
            {[...tags.map((t) => ({ id: t.id, name: t.name, fill: fillOf(t.color, mode) })), ...kinds.filter((k) => view !== 'year' && (k.id !== 'money' || settings.money))].map((l) => (
              <TagChip key={l.id} role="checkbox" name={l.name} fill={l.fill} on={!hidden.includes(l.id)} onPress={() => toggle(l.id)} />
            ))}
            <Press accessibilityRole="button" accessibilityLabel="Edit your tags" onPress={() => { tick(); setTagging(true); }} style={[styles.tags, { backgroundColor: accent.soft }]}>
              <Icon name="tag" size={15} color={accent.strong} /><T kind="small" color={accent.strong}>Tags</T>
            </Press>
          </View>
        </View>
      </Screen>
      {tagging ? <TagsSheet onClose={() => setTagging(false)} /> : null}
      {sheets}
    </>
  );
}

const useStyles = themed((colors) => ({
  card: { paddingHorizontal: space.m, paddingVertical: space.s, gap: space.s },
  head: { flexDirection: 'row', alignItems: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.m, borderRadius: radius.pill, borderColor: colors.line },
}));
