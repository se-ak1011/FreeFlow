import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { SwitchRow } from '@/components/forms';
import { T } from '@/components/ui';
import { changeReminders, useReminders } from '@/features/reminders/store';
import { today } from '@/lib/dates';
import { confirm, notify } from '@/lib/dialogs';

/** The part of the phone in modules/quiet. An iPhone doesn't let apps near it. */
interface Native { allowed: () => boolean; isOn: () => boolean; set: (on: boolean) => void; ask: () => void }
const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('Quiet') : null;
const isOn = () => { try { return Boolean(native?.isOn()); } catch { return false; } };

/** Do Not Disturb: the switch of the phone itself on Android, and what an app can do on an iPhone. */
export function Quiet() {
  return native ? <OfPhone native={native} /> : <OfApp />;
}

function OfPhone({ native }: { native: Native }) {
  const [on, setOn] = useState(isOn);
  // It can be switched anywhere on the phone.
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') setOn(isOn()); });
    return () => listener.remove();
  }, []);
  const change = (next: boolean) => {
    try {
      if (!native.allowed()) {
        return confirm('Let Free-Flow do this?', 'Your phone opens a list of apps. Switch Free-Flow on there, and come back. You only do this once.', 'Open it', () => native.ask());
      }
      native.set(next);
      setOn(next);
      // The phone takes a moment, and can say no: something else may keep it on.
      setTimeout(() => setOn(isOn()), 600);
    } catch { notify('Your phone didn’t let Free-Flow do this. You can switch it by pulling down from the top of your screen.'); }
  };
  return <SwitchRow icon="bell-off" title="Do Not Disturb" detail="Your whole phone goes quiet. Your alarms still ring" on={on} onChange={change} />;
}

function OfApp() {
  const { on, quiet } = useReminders().settings;
  const now = quiet === today();
  return (
    <>
      {on ? <SwitchRow icon="bell-off" title="No reminders for the rest of today" detail="From Free-Flow. Your alarms still ring" on={now} onChange={(v) => void changeReminders({ quiet: v ? today() : null })} /> : null}
      {Platform.OS === 'ios' ? <T kind="small">An iPhone doesn’t let apps switch on Do Not Disturb. You can: pull down from the top right corner, hold Focus, and tap Do Not Disturb or Sleep. Your alarms from here still ring.</T> : null}
    </>
  );
}
