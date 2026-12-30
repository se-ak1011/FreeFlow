import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Segments } from '@/components/forms';
import { themed } from '@/components/look';
import { Button, Card, IconButton, Screen, T, useLook } from '@/components/ui';
import { addDays, addMonths, monthLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { DaySheet } from './day-sheet';
import { weekLabel, weekOf } from './entries';
import { fortnightOf, length, pictureOf, toneOfTag, twoLabel, type Picture } from './picture';
import { Pictures } from './pictures';
import { TagChip } from './sheets';
import { useSeen, type CalendarOf } from './use-calendar';
import { MonthView, WeekView, YearView } from './views';

const views = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }, { value: 'pictures', label: 'Pictures' }] as const;

type Span = (typeof views)[number]['value'];
/** What a legend can leave out: a tag, a kind of thing, or a business. */
export interface Shown { id: string; name: string; fill: string; /** Not in the year. */ short?: boolean }

/** A calendar to leaf through. Pressing a day shows what is on it, and adds to it. */
export function CalendarBoard({ calendar: whole, open: loose = false, views: some = ['week', 'month', 'year', 'pictures'], view, onView, picture, onPicture, day, onDay: setDay }: {
  calendar: CalendarOf; /** Without a card around it. */ open?: boolean; views?: Span[]; view: Span; onView: (view: Span) => void; picture?: Picture; onPicture?: (picture: Picture) => void; day: string; onDay: (day: string) => void;
}) {
  const styles = useStyles();
  const [open, setOpen] = useState<string | null>(null);
  const calendar = useSeen(whole);
  const { between, events, sheets } = calendar;
  const Around = loose ? View : Card;
  const two = fortnightOf(day, today());
  const month = day.slice(0, 7);
  const year = day.slice(0, 4);
  /** One page further or back. In a month or year that isn't this one, it opens on the first. */
  const turn = (step: -1 | 1) => {
    tick();
    const goTo = (first: string, length: number) => setDay(today() >= first && today().slice(0, length) === first.slice(0, length) ? today() : first);
    if (view === 'week') setDay(addDays(day, 7 * step));
    else if (view === 'pictures') setDay(addDays(two[0], length * step));
    else if (view === 'month') goTo(`${addMonths(month, step)}-01`, 7);
    else goTo(`${Number(year) + step}-01-01`, 4);
  };
  const press = (d: string) => { tick(); setDay(d); setOpen(d); };
  const week = weekOf(day);
  const atNow = view === 'pictures' ? two[0] === today() : view === 'week' ? week.includes(today()) : view === 'month' ? month === today().slice(0, 7) : year === today().slice(0, 4);
  const what = { week: 'week', month: 'month', year: 'year', pictures: 'two weeks' }[view];
  return (
    <>
      <Segments name="How much to see" options={views.filter((v) => some.includes(v.value))} value={view} onChange={onView} />
      {calendar.who ? <Segments name="Whose calendar" {...calendar.who} /> : null}
      <Around style={loose ? { gap: space.s } : styles.card}>
        <View style={styles.head}>
          <IconButton name="chevron-left" label={`Previous ${what}`} onPress={() => turn(-1)} />
          <T kind="heading" size={19} style={{ flex: 1, textAlign: 'center' }}>{view === 'week' ? weekLabel(day) : view === 'month' ? monthLabel(month) : view === 'pictures' ? twoLabel(two) : year}</T>
          <IconButton name="chevron-right" label={`Next ${what}`} onPress={() => turn(1)} />
        </View>
        {view === 'pictures' ? <Pictures calendar={calendar} picture={pictureOf(picture)} onPicture={(p) => onPicture?.(p)} day={day} onDay={setDay} />
          : view === 'week' ? <WeekView day={day} entries={between(week[0], week[6])} onAdd={calendar.fixed ? undefined : press} onOpen={calendar.open} />
          : view === 'month' ? <MonthView month={month} selected={day} entries={between(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1))} onSelect={press} />
          : <YearView year={year} onMonth={(m) => { tick(); setDay(m === today().slice(0, 7) ? today() : `${m}-01`); onView('month'); }}
              // What comes back every week or month would fill the whole year.
              entries={between(`${year}-01-01`, `${year}-12-31`).filter((e) => e.source.kind === 'todo' || e.source.kind === 'birthday' || (e.source.kind === 'event' && (e.source.event.repeats === 'once' || e.source.event.repeats === 'yearly')))} />}
        {atNow ? null : <Button small kind="plain" label="Back to today" onPress={() => setDay(today())} />}
        {events.isPending ? <T kind="small" style={{ textAlign: 'center' }}>Loading {year}…</T> : null}
        {(view === 'month' || view === 'week') && !calendar.fixed ? <T kind="small" size={13} style={{ textAlign: 'center' }}>Press a day to add something.</T> : null}
      </Around>
      {open ? <DaySheet key={open} day={open} calendar={calendar} onClose={() => setOpen(null)} /> : null}
      {sheets}
    </>
  );
}

/** Week, month, year, and two weeks as a picture. For the calendar at home and the one of the businesses. */
export function CalendarPage({ title, audience, action, root, calendar, view = 'month', picture, remember, legend, note, beside, day: held, onDay: hold }: {
  title: string; audience: string; action?: ReactNode; root?: boolean; calendar: CalendarOf;
  view?: Span; picture?: Picture; remember: (values: { view?: Span; picture?: Picture; hidden?: string[] }) => void; legend: Shown[]; note: string; /** After the legend. */ beside?: ReactNode;
  /** For who needs to know which day it is about. */
  day?: string; onDay?: (day: string) => void;
}) {
  const styles = useStyles();
  const { tones } = useLook();
  const [own, setOwn] = useState(today());
  const [day, setDay] = [held ?? own, hold ?? setOwn];
  const { hidden, loads } = calendar;
  const toggle = (id: string) => remember({ hidden: hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden.filter((h) => legend.some((l) => l.id === h)), id] });
  /** In a picture the tags have the shades of someone's own colours. */
  const shade = (id: string) => { const i = calendar.tags.findIndex((t) => t.id === id); return i < 0 ? tones.lilac.strong : calendar.tags.length > 1 ? tones[toneOfTag(i)].fill : tones.violet.fill; };
  return (
    <Screen root={root} title={title} audience={audience} action={action} loads={loads}>
      <CalendarBoard calendar={calendar} view={view} onView={(v) => remember({ view: v })} picture={picture} onPicture={(p) => remember({ picture: p })} day={day} onDay={setDay} />
      {legend.length || beside ? (
        <View style={{ gap: space.s }}>
          {note ? <T kind="small">{note}</T> : null}
          <View style={styles.legend}>
            {legend.filter((l) => view !== 'year' || !l.short).map((l) => <TagChip key={l.id} role="checkbox" name={l.name} fill={view === 'pictures' ? shade(l.id) : l.fill} on={!hidden.includes(l.id)} onPress={() => toggle(l.id)} />)}
            {beside}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = themed(() => ({
  card: { paddingHorizontal: space.m, paddingVertical: space.s, gap: space.s },
  head: { flexDirection: 'row', alignItems: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
}));
