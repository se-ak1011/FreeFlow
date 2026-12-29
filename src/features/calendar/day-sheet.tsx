import { useState } from 'react';
import { View } from 'react-native';
import { Field, Sheet, TimeField } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useAction } from '@/lib/data';
import { dayLabel } from '@/lib/dates';
import { success } from '@/lib/haptics';
import { space } from '@/theme';
import { onDay } from './entries';
import type { CalendarOf } from './use-calendar';
import { EntryRow } from './views';

/** One day of a calendar: what is on it, and something new with only a name and maybe a time. */
export function DaySheet({ day, calendar, onClose }: { day: string; calendar: CalendarOf; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState<string | null>(null);
  const { act, busy } = useAction();
  const list = onDay(calendar.between(day, day), day);
  const save = async () => { if (await act(() => calendar.quick(day, title.trim(), time))) { success(); onClose(); } };
  return (
    <Sheet title={dayLabel(day)} onClose={onClose}>
      {list.length ? <View>{list.map((e) => <EntryRow key={e.key} entry={e} onOpen={(entry) => { onClose(); calendar.open(entry); }} />)}</View> : <T kind="small">Nothing planned yet.</T>}
      {calendar.fixed ? null : (
        <View style={{ gap: space.m }}>
          <Field label="Add something" placeholder="What’s happening?" value={title} onChangeText={setTitle} maxLength={200} />
          <TimeField label="Time, if it has one" value={time} onChange={setTime} />
          <Button label="Add to calendar" busy={busy} disabled={!title.trim()} onPress={() => void save()} />
          <Button small kind="plain" label="Place, reminder, repeats and more" onPress={() => { onClose(); calendar.add(day, time ?? undefined, title.trim()); }} />
        </View>
      )}
    </Sheet>
  );
}
