import { useState } from 'react';
import { View } from 'react-native';
import { Chips, DateField, TimeField } from '@/components/forms';
import { space } from '@/theme';
import { addDays, today } from '@/lib/dates';
import { beforeLabel, type Own } from './plan';
import { setOwn, useReminders } from './store';

/** What a sheet shows, and what to call once the event or task is saved. */
export function useOwn(id: string | undefined) {
  const { settings } = useReminders();
  const [own, set] = useState<Own | null>(id ? settings.own[id] ?? null : null);
  const [touched, setTouched] = useState(false);
  return { own, change: (next: Own | null) => { setTouched(true); set(next); }, save: async (saved: string) => { if (touched) await setOwn(saved, own); } };
}

/** For one event: the usual reminder, another moment, or none. */
export function EventReminder({ own, onChange, timed }: { own: Own | null; onChange: (own: Own | null) => void; timed: boolean }) {
  const { settings: { on, before } } = useReminders();
  const usually = on && timed && before !== null ? `As usual: ${beforeLabel(before).toLowerCase()}` : 'No';
  const options = [
    { value: 'usual' as const, label: usually },
    ...(timed ? [0, 60, 24 * 60] : [24 * 60]).map((value) => ({ value, label: beforeLabel(value) })),
    ...(on && timed && before !== null ? [{ value: null, label: 'Not this one' }] : []),
  ].filter((o) => !(on && timed && o.value === before && !(own && 'before' in own && own.before === before)));
  return <Chips label="Remind me, on this phone" options={options} value={own && 'before' in own ? own.before : 'usual'} onChange={(v) => onChange(v === 'usual' ? null : { before: v })} />;
}

/** For a task: a day and a time. */
export function TaskReminder({ own, onChange }: { own: Own | null; onChange: (own: Own | null) => void }) {
  const at = own && 'day' in own ? own : null;
  return (
    <View style={{ gap: space.m }}>
      <Chips label="Remind me, on this phone" options={[{ value: false, label: 'No' }, { value: true, label: 'At a time' }]} value={Boolean(at)}
        onChange={(v) => onChange(v ? at ?? { day: addDays(today(), 1), time: '10:00' } : null)} />
      {at ? (
        <View style={{ flexDirection: 'row', gap: space.m }}>
          <View style={{ flex: 1 }}><DateField label="Remind on" value={at.day} onChange={(day) => day && onChange({ ...at, day })} /></View>
          <View style={{ flex: 1 }}><TimeField label="Remind at" value={at.time} onChange={(time) => onChange(time ? { ...at, time } : null)} /></View>
        </View>
      ) : null}
    </View>
  );
}
