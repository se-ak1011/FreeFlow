import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Empty, Screen, T } from '@/components/ui';
import { NotAllowed } from '@/features/clock/allowed';
import type { Alarm } from '@/features/clock/clock';
import { firstTimer } from '@/features/clock/dial';
import { ClockLooks, LiveClock } from '@/features/clock/live';
import { AlarmRow, AlarmSheet, QuickTimers, TimerRow } from '@/features/clock/parts';
import { SleepCard } from '@/features/clock/sleep';
import { useClock } from '@/features/clock/store';

export default function ClockPage() {
  const { alarms, timers } = useClock();
  const [setting, setSetting] = useState(false);
  const [editing, setEditing] = useState<Alarm | 'new' | null>(null);
  return (
    <>
      <Screen title="Clock" audience="Rings on this phone only" locked>
        <LiveClock size={230} setting={setting} onSetting={setSetting} />
        <NotAllowed />
        {timers.filter((t) => t !== firstTimer(timers)).map((t) => <Card key={t.id}><TimerRow timer={t} large /></Card>)}
        {setting ? null : <Card><QuickTimers onOther={() => setSetting(true)} /></Card>}
        <SleepCard />
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T kind="heading" style={{ flex: 1 }}>Alarms</T>
            <Button small kind="soft" icon="plus" label="New alarm" onPress={() => setEditing('new')} />
          </View>
          {alarms.length ? <View>{alarms.map((a) => <AlarmRow key={a.id} alarm={a} onEdit={() => setEditing(a)} />)}</View> : <Empty text="For waking up, medication or leaving on time." />}
        </Card>
        <Card><ClockLooks /></Card>
      </Screen>
      {editing ? <AlarmSheet alarm={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
