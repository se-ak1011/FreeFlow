import { useState } from 'react';
import { View } from 'react-native';
import { Segments, Sheet, SwitchRow, TimeField } from '@/components/forms';
import { Button, Card, T } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { about, parts, sleepAtFirst, type Part, type Sleep } from '@/features/day/morning';
import { toMinute, toTime } from '@/features/day/plan';
import { useMorning } from '@/features/day/use-morning';
import { phone } from '@/features/reminders/phone';
import { changeReminders, useReminders } from '@/features/reminders/store';
import { notify } from '@/lib/dialogs';
import { success } from '@/lib/haptics';
import { space } from '@/theme';
import { useAsk } from './allowed';
import { saveWake, useClock } from './store';

const nightOf = ({ bed, up }: Sleep[Part]) => (toMinute(up) - toMinute(bed) + 24 * 60) % (24 * 60);

/** When someone sleeps, with alarms that wake them. */
export function SleepCard() {
  const { sleep } = useCouple().settings.style;
  const { usual, known } = useMorning();
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T kind="heading" style={{ flex: 1 }}>Sleep</T>
        <Button small kind="soft" icon={sleep ? 'edit-2' : 'moon'} label={sleep ? 'Change' : 'Set it up'} name={sleep ? 'Change your sleep schedule' : 'Set up your sleep schedule'} onPress={() => setOpen(true)} />
      </View>
      {sleep ? (
        <SleepTimes sleep={sleep} />
      ) : <T kind="small">When you sleep, with an alarm to wake you and a sign when it’s time for bed. Flow then starts the day with you.</T>}
      {known.length >= 5 && usual !== null ? <T kind="small">{`Lately your day starts around ${toTime(Math.round(usual / 5) * 5)}.`}</T> : null}
      {open ? <SleepSheet onClose={() => setOpen(false)} /> : null}
    </Card>
  );
}

/** From when until when, and whether this phone wakes them. */
export function SleepTimes({ sleep }: { sleep: Sleep }) {
  const wakes = useClock().alarms.some((a) => a.wake && a.on);
  return (
    <View style={{ gap: space.s }}>
      {parts.map((p) => (
        <View key={p.value} style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.m }}>
          <T kind="label" style={{ flex: 1 }}>{p.label}</T>
          <T kind="heading" size={20} accessibilityRole="none">{`${sleep[p.value].bed} to ${sleep[p.value].up}`}</T>
        </View>
      ))}
      <T kind="small">{wakes ? 'This phone wakes you.' : 'No alarm on this phone.'}</T>
    </View>
  );
}

export function SleepSheet({ onClose }: { onClose: () => void }) {
  const { settings, change } = useSettings();
  const { alarms } = useClock();
  const { bed: tellsBed } = useReminders().settings;
  const ask = useAsk();
  const known = settings.style.sleep;
  const [sleep, setSleep] = useState<Sleep>(known ?? sleepAtFirst);
  const [part, setPart] = useState<Part>('week');
  const isOn = (p: Part) => (known ? alarms.some((a) => a.wake === p && a.on) : true);
  const [wakes, setWakes] = useState<Record<Part, boolean>>({ week: isOn('week'), end: isOn('end') });
  const [bedtime, setBedtime] = useState(known ? tellsBed : true);
  const now = sleep[part];
  const set = (values: Partial<Sleep[Part]>) => setSleep({ ...sleep, [part]: { ...now, ...values } });
  const save = async () => {
    success();
    onClose();
    void change({ style: { ...settings.style, sleep } });
    await saveWake({ week: wakes.week ? sleep.week.up : null, end: wakes.end ? sleep.end.up : null });
    if (wakes.week || wakes.end) await ask('alarm');
    const allowed = bedtime && await phone.ask();
    if (bedtime && !allowed) notify('Your phone doesn’t let Free-Flow send notifications yet, so it can’t tell you when it’s time for bed. You can allow them in its settings.');
    await changeReminders({ bed: Boolean(allowed) });
  };
  return (
    <Sheet title="Your sleep" onClose={onClose}>
      <Segments name="Which nights?" options={parts.map(({ value, label }) => ({ value, label }))} value={part} onChange={setPart} />
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <View style={{ flex: 1 }}><TimeField label="Bedtime" value={now.bed} onChange={(bed) => { if (bed) set({ bed }); }} /></View>
        <View style={{ flex: 1 }}><TimeField label="Wake up" value={now.up} onChange={(up) => { if (up) set({ up }); }} /></View>
      </View>
      <T kind="small">{`${about(nightOf(now)).replace('about ', '')} of sleep. ${part === 'week' ? 'Sunday to Thursday night.' : 'Friday and Saturday night.'}`}</T>
      <View>
        <SwitchRow icon="bell" title={part === 'week' ? 'Wake me on weekdays' : 'Wake me at weekends'} detail="A real alarm, also when the app is closed" on={wakes[part]} onChange={(on) => setWakes({ ...wakes, [part]: on })} />
        <SwitchRow icon="moon" title="Tell me when it’s time for bed" detail="A quiet message, half an hour before" on={bedtime} onChange={setBedtime} />
      </View>
      <Button label="Save" onPress={() => void save()} />
      <T kind="small" size={13}>Alarms ring on this phone only.</T>
    </Sheet>
  );
}
