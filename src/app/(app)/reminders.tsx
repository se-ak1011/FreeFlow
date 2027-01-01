import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { Group, Picks, SwitchRow, TimeField } from '@/components/forms';
import { Button, Card, Empty, List, Row, Screen, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { SilentLine } from '@/features/clock/quiet';
import { clockTime } from '@/features/clock/clock';
import { phone } from '@/features/reminders/phone';
import { aDay, beforeLabel, dayTime } from '@/features/reminders/plan';
import { nudgeKinds } from '@/features/reminders/nudges';
import { changeReminders, switchOn, useReminders } from '@/features/reminders/store';
import { dayLabel, stampLabel, today } from '@/lib/dates';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { space } from '@/theme';

const moments = [0, 15, 30, 60, 120, aDay, 3 * aDay, 7 * aDay].map((value) => ({ value, label: beforeLabel(value) }));

export default function Reminders() {
  const { settings: { money, business }, partner } = useCouple();
  const { settings, coming } = useReminders();
  const { on, before, morning, evening, payments, show, quiet, off } = settings;
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    const check = () => { phone.allowed().then(setAllowed).catch(() => {}); };
    check();
    const listener = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => listener.remove();
  }, []);
  const quietNow = quiet === today();
  return (
    <Screen title="Reminders" audience="On this phone only" locked>
      <SilentLine />
      <List>
        <SwitchRow icon="bell" title="Remind me" detail={on ? undefined : 'Your own events, to-dos and payments'} on={on} onChange={(v) => { if (v) void switchOn().then(setAllowed); else void changeReminders({ on: false }); }} />
        {on ? <SwitchRow icon="moon" title="Quiet for today" detail="They start again tomorrow" on={quietNow} onChange={(v) => void changeReminders({ quiet: v ? today() : null })} /> : null}
      </List>
      {!allowed ? (
        <Card tint>
          <T>Your phone doesn’t let Free-Flow send notifications.</T>
          <Button small kind="soft" label="Allow it" onPress={() => void phone.ask().then(setAllowed)} />
        </Card>
      ) : null}
      {partner ? (
        <Group title={`From ${partner.display_name}`} note={`What ${partner.display_name} does comes up on this phone. What is only theirs never does.`}>
          <List>{nudgeKinds.map((k) => <SwitchRow key={k.value} title={k.label} detail={k.detail} on={!off.includes(k.value)} onChange={(v) => void changeReminders({ off: v ? off.filter((o) => o !== k.value) : [...off, k.value] })} />)}</List>
        </Group>
      ) : null}
      {on ? (
        <>
          <Group title="Before an event" note={`As many as you like. Days before, they come at ${evening ?? dayTime}. You can choose something else for one event, under its More options.`}>
            <Picks options={moments} values={before} onChange={(v) => void changeReminders({ before: v })} />
          </Group>
          <Group title="The day in one message" note="Only when there is something. To-dos that are late are never in it.">
            <List>
              <SwitchRow icon="sun" title="In the morning" detail="What is on today" on={morning !== null} onChange={(v) => void changeReminders({ morning: v ? '08:30' : null })} />
              {morning ? <View style={{ paddingBottom: space.m }}><TimeField label="Morning message" value={morning} onChange={(v) => void changeReminders({ morning: v })} /></View> : null}
              <SwitchRow icon="sunset" title="The evening before" detail="What is on tomorrow" on={evening !== null} onChange={(v) => void changeReminders({ evening: v ? '19:00' : null })} />
              {evening ? <View style={{ paddingBottom: space.m }}><TimeField label="Evening message" value={evening} onChange={(v) => void changeReminders({ evening: v })} /></View> : null}
              {money ? <SwitchRow icon="credit-card" title="Payments too" detail="Only what it is for, never the amount" on={payments} onChange={(v) => void changeReminders({ payments: v })} /> : null}
            </List>
          </Group>
          <List>
            {business ? <SwitchRow icon="briefcase" title="Business too" detail="Its to-dos and events. Big to-dos also when they turn red" on={settings.business} onChange={(v) => void changeReminders({ business: v })} /> : null}
            <SwitchRow icon="eye" title="Say what it is about" detail={show ? 'Titles show on a locked screen' : 'It only says that there is something'} on={show} onChange={(v) => void changeReminders({ show: v })} />
          </List>
          <Group title="Coming up" note={partner ? `Open the app now and then: that is when this phone hears what ${partner.display_name} added.` : undefined}>
            {coming.length ? <List>{coming.slice(0, 5).map((r) => <Row key={r.id} title={r.id.startsWith('morning:') ? 'Morning message' : r.id.startsWith('bed:') ? 'Bedtime' : r.id.startsWith('evening:') ? 'Evening message' : r.title} detail={r.body.replaceAll('\n', ', ')} right={<T kind="small">{dayLabel(today()) === stampLabel(new Date(r.at).toISOString()) ? '' : `${stampLabel(new Date(r.at).toISOString())} `}{clockTime(r.at)}</T>} />)}</List>
              : <Empty text="Nothing planned for the coming month." />}
          </Group>
          <Button kind="soft" icon="bell" label="Try one now" onPress={() => void phone.test().then(() => notify('It comes in 5 seconds. Lock your phone to see it there.')).catch((e) => notify(errorMessage(e)))} />
        </>
      ) : <T kind="small">Events, to-dos and payments, at moments you choose. For something that has to wake you or ring, use an alarm on the Clock page.</T>}
    </Screen>
  );
}
