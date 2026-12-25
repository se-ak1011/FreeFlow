import { useState } from 'react';
import { View } from 'react-native';
import { Chips, DateField, Picks, TimeField } from '@/components/forms';
import { T } from '@/components/ui';
import { space } from '@/theme';
import { addDays, today } from '@/lib/dates';
import { aDay, beforeLabel, dayTime, type Own } from './plan';
import { setOwn, useReminders } from './store';

/** What a sheet shows, and what to call once the event or task is saved. */
export function useOwn(id: string | undefined) {
  const { settings } = useReminders();
  const [own, set] = useState<Own | null>(id ? settings.own[id] ?? null : null);
  const [touched, setTouched] = useState(false);
  return { own, change: (next: Own | null) => { setTouched(true); set(next); }, save: async (saved: string) => { if (touched) await setOwn(saved, own); } };
}

const some = [0, 60, aDay, 3 * aDay, 7 * aDay];
/** For one event: as usual until someone changes it, as many as they like. */
export function EventReminder({ own, onChange, timed }: { own: Own | null; onChange: (own: Own | null) => void; timed: boolean }) {
  const { settings: { on, before, evening } } = useReminders();
  const fits = (minutes: number) => timed || (minutes > 0 && minutes % aDay === 0);
  const chosen = (own && 'before' in own ? own.before : on ? before : []).filter(fits);
  const options = [...new Set([...some.filter(fits), ...chosen])].sort((a, b) => a - b).map((value) => ({ value, label: beforeLabel(value) }));
  return (
    <View style={{ gap: space.s }}>
      <Picks label="Remind me, on this phone" options={options} values={chosen} onChange={(values) => onChange({ before: values })} />
      {chosen.some((m) => m && m % aDay === 0) ? <T kind="small">{`Days before, it comes at ${evening ?? dayTime}.`}</T> : null}
    </View>
  );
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
