import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { SwitchRow } from '@/components/forms';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { changeReminders, useSilent } from '@/features/reminders/store';
import { confirm, notify } from '@/lib/dialogs';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';

/** The part of the phone in modules/quiet. An iPhone doesn't let apps near it. */
interface Native { allowed: () => boolean; isOn: () => boolean; set: (on: boolean) => void; ask: () => void }
const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('Quiet') : null;
const isOn = () => { try { return Boolean(native?.isOn()); } catch { return false; } };

/** Do Not Disturb: the switch of the phone itself on Android, and only the app on an iPhone. */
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

/** Only the app, because an iPhone doesn't let apps switch off the rest. */
function OfApp() {
  const silent = useSilent();
  return (
    <View>
      <SwitchRow icon="bell-off" title="Do Not Disturb" detail="No reminders, sticky notes or banners from Free-Flow until you switch it off. Your alarms still ring" on={silent} onChange={(v) => void changeReminders({ silent: v })} />
      {Platform.OS === 'ios' ? <T kind="small">For your whole iPhone: pull down from the top right corner, hold Focus, and tap Do Not Disturb.</T> : null}
    </View>
  );
}

/** On Home, so that nobody forgets it is on. */
export function SilentLine() {
  const accent = useAccent();
  if (!useSilent()) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
      <Icon name="bell-off" size={16} color={accent.strong} />
      <T kind="small" style={{ flex: 1 }}>Do Not Disturb is on.</T>
      <Button small kind="plain" label="Turn it off" name="Turn off Do Not Disturb" onPress={() => { tick(); void changeReminders({ silent: false }); }} />
    </View>
  );
}
