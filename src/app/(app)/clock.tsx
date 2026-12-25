import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Empty, Screen, T } from '@/components/ui';
import { NotAllowed } from '@/features/clock/allowed';
import { clockTime, type Alarm } from '@/features/clock/clock';
import { AlarmRow, AlarmSheet, QuickTimers, TimerRow } from '@/features/clock/parts';
import { useClock, useNow } from '@/features/clock/store';
import { space } from '@/theme';

export default function ClockPage() {
  const { alarms, timers } = useClock();
  const [editing, setEditing] = useState<Alarm | 'new' | null>(null);
  return (
    <>
      <Screen title="Clock" audience="Rings on this phone only" locked>
        <Time />
        <NotAllowed />
        {timers.map((t) => <Card key={t.id}><TimerRow timer={t} large /></Card>)}
        <Card><QuickTimers /></Card>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T kind="heading" style={{ flex: 1 }}>Alarms</T>
            <Button small kind="soft" icon="plus" label="New alarm" onPress={() => setEditing('new')} />
          </View>
          {alarms.length ? <View>{alarms.map((a) => <AlarmRow key={a.id} alarm={a} onEdit={() => setEditing(a)} />)}</View> : <Empty text="For waking up, medication or leaving on time." />}
        </Card>
      </Screen>
      {editing ? <AlarmSheet alarm={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

function Time() {
  const now = useNow();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.s }}>
      <T kind="title" size={68} accessibilityRole="none">{clockTime(now)}</T>
      <T kind="small">{new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</T>
    </View>
  );
}
