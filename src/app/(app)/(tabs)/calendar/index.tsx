import { useState } from 'react';
import { AccountButton } from '@/components/account-button';
import { Press } from '@/components/motion';
import { Icon, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { fillOf, kindColors } from '@/features/calendar/entries';
import { CalendarPage } from '@/features/calendar/page';
import { TagsSheet } from '@/features/calendar/sheets';
import { useCalendar } from '@/features/calendar/use-calendar';
import { today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { radius, space } from '@/theme';

export default function Calendar() {
  const { partner } = useCouple();
  const { settings, change } = useSettings();
  const accent = useAccent();
  const { mode } = useLook();
  const [day, setDay] = useState(today());
  const [tagging, setTagging] = useState(false);
  const calendar = useCalendar(day.slice(0, 4));
  const kinds = [{ id: 'tasks', name: 'To-dos', fill: kindColors[mode].task, short: true }, ...(settings.money ? [{ id: 'money', name: 'Money', fill: kindColors[mode].money, short: true }] : [])];
  const view = settings.style.calendar?.view;
  return (
    <>
      <CalendarPage root title="Calendar" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} action={<AccountButton />}
        calendar={calendar} day={day} onDay={setDay} view={view} remember={(values) => void change({ style: { ...settings.style, calendar: { ...settings.style.calendar, ...values } } })}
        legend={[...calendar.tags.map((t) => ({ id: t.id, name: t.name, fill: fillOf(t.color, mode) })), ...kinds]}
        note={view === 'year' ? 'Events in their colours. Tap one to leave it out. Weekly and monthly ones, to-dos and money are in the other views.' : 'What you see. Tap one to leave it out.'}
        beside={(
          <Press accessibilityRole="button" accessibilityLabel="Edit your tags" onPress={() => { tick(); setTagging(true); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: accent.soft }}>
            <Icon name="tag" size={15} color={accent.strong} /><T kind="small" color={accent.strong}>Tags</T>
          </Press>
        )} />
      {tagging ? <TagsSheet onClose={() => setTagging(false)} /> : null}
    </>
  );
}
