import { useState } from 'react';
import { Platform } from 'react-native';
import { Group, Segments, SwitchRow } from '@/components/forms';
import { List, Row } from '@/components/ui';
import { RingQuestion, useWorkRing } from '@/features/day/ring-choice';
import { removeTag } from '@/features/energy/api';
import { canPin, pin } from '@/features/notes/shortcut';
import { useReminders } from '@/features/reminders/store';
import { lockMoney } from '@/features/locked/money';
import { useAction } from '@/lib/data';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { tick } from '@/lib/haptics';
import { setCheckInRhythm } from './api';
import { useCouple, useSettings } from './session';

const rhythms = [{ value: 7, label: 'Weekly' }, { value: 14, label: 'Every 2 weeks' }, { value: 30, label: 'Monthly' }];

/** How the app behaves, in Settings: what someone uses, and when it says something. */
export function Habits() {
  const { me, partner, relationship, couple } = useCouple();
  const { settings, change } = useSettings();
  const { act } = useAction();
  const reminders = useReminders().settings;
  const ring = useWorkRing();
  const [asking, setAsking] = useState(false);
  const switchEnergy = async (energy: boolean) => {
    // A tag nobody can reach any more shouldn't stay on.
    if (!energy && !await act(() => removeTag(me.id))) return;
    // Pages that were arranged before get its card too.
    const layouts = Object.fromEntries(Object.entries(settings.layouts).map(([area, cards]) =>
      [area, energy && (area === 'home' || area === 'me') && !cards.some((c) => c.id === 'energy') ? [cards[0], { id: 'energy' }, ...cards.slice(1)].filter(Boolean) : cards]));
    await change({ energy, layouts });
  };
  const quickNote = () => { tick(); if (canPin()) void pin().catch((error) => notify(errorMessage(error))); else notify('Hold the Free-Flow icon on your home screen, and choose Quick note.'); };
  return (
    <>
      {asking ? <RingQuestion onClose={() => setAsking(false)} /> : null}
      <Group title="What you use" note="Switching something off keeps everything in it. Only your own app changes.">
        <List>
          <SwitchRow icon="credit-card" title="Money" detail="Now, the future and the family after you" on={settings.money} onChange={(money) => void change({ money })} />
          <SwitchRow icon="briefcase" premium title="Business and Tax pot" detail="Ideas, to-dos, income and receipts" on={settings.business} onChange={(business) => { void change({ business }); if (business && ring.rings) setAsking(true); }} />
          {settings.money || settings.business ? <SwitchRow icon="lock" title="Lock money with a PIN" detail="Money, Business and Tax pot, and every amount on Home" on={settings.style.moneyLock !== 'off'} onChange={(on) => { lockMoney(); void change({ style: { ...settings.style, moneyLock: on ? undefined : 'off' } }); }} /> : null}
          {ring.asks ? <SwitchRow icon="target" title="Business as a ring" detail="On the clock on Home, next to its own shape" on={ring.on} onChange={ring.set} /> : null}
          <SwitchRow icon="battery-charging" title="Energy card" detail="For low days: shows what is enough" on={settings.energy} onChange={(on) => void switchEnergy(on)} />
          {relationship ? <SwitchRow icon="message-circle" title="Flow button" detail="Talk to Flow from every page" on={!settings.style.flow?.off} onChange={(on) => void change({ style: { ...settings.style, flow: { ...settings.style.flow, off: !on } } })} /> : null}
        </List>
      </Group>
      {relationship && couple && partner ? (
        <Group title="Check in with each other" note={`${partner.display_name} sees the same rhythm.`}>
          <Segments name="How often do you want to check in?" options={rhythms} value={relationship.check_in_every_days} onChange={(days) => void act(() => setCheckInRhythm(relationship.id, days))} />
        </Group>
      ) : null}
      {relationship ? (
        <Group title="Your mornings" note="Up at 9? Then breakfast is at 9, and the rest of your routine follows. Appointments stay where they are.">
          <List>
            <SwitchRow icon="sunrise" title="Flow starts the day with you" detail="Asks if you’re up when you open the app" on={settings.style.morning !== 'off'} onChange={(on) => void change({ style: { ...settings.style, morning: on ? undefined : 'off' } })} />
            <Row icon="moon" title="Sleep schedule" detail={settings.style.sleep ? `${settings.style.sleep.week.bed} to ${settings.style.sleep.week.up} on weekdays` : 'Bedtime, and alarms to wake you'} href="/clock" />
          </List>
        </Group>
      ) : null}
      {relationship || Platform.OS !== 'web' ? (
        <Group title="On this phone">
          <List>
            {relationship ? <Row icon="bell" title="Reminders" detail={reminders.on ? 'On for this phone' : 'Off'} href="/reminders" /> : null}
            {Platform.OS === 'web' ? null : <Row icon="plus-square" title="Quick note on your home screen" detail={Platform.OS === 'ios' ? 'Hold the Free-Flow icon' : 'An icon of its own'} onPress={quickNote} />}
          </List>
        </Group>
      ) : null}
    </>
  );
}
