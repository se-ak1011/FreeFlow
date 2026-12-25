import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { Button, Card, T } from '@/components/ui';
import { notify } from '@/lib/dialogs';
import type { Ring } from './clock';
import { phone } from './ring';
import type { Allowed } from './ring.types';
import { alarmsOff, catchUp } from './store';

const old = 'Alarms need iOS 26 or newer. You can update your iPhone in Settings, General, Software Update.';

/** Asks the phone for permission when someone sets something that has to ring, and only then. */
export const useAsk = () => useCallback(async (kind: Ring['kind']) => {
  if (await phone.allowed() === 'yes') return;
  const now = await phone.ask();
  // What it refused before, it takes now.
  await catchUp();
  if (now === 'no') notify('It won’t ring until you allow it. Tap Allow it on the Clock page.');
  if (now !== 'old') return;
  if (kind === 'alarm') await alarmsOff();
  notify(kind === 'alarm' ? old : `This timer runs on screen, but it won’t ring. ${old}`);
}, []);

/** Says it on the page when the phone won't ring, or not on a locked screen. */
export function NotAllowed() {
  const [state, setState] = useState<Allowed>('yes');
  useEffect(() => {
    const check = () => { phone.allowed().then(setState).catch(() => {}); };
    check();
    const listener = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => listener.remove();
  }, []);
  if (state === 'yes') return null;
  if (state === 'old') return <Card tint><T>{old} Until then, timers only run on screen.</T></Card>;
  return (
    <Card tint>
      <T>{state === 'no' ? 'Your phone needs to let Free-Flow ring.' : 'Alarms ring, but don’t light up a locked screen yet.'}</T>
      <Button small kind="soft" label={state === 'no' ? 'Allow it' : 'Change that'} onPress={() => void (async () => {
        const now = state === 'no' ? await phone.ask() : state;
        setState(now);
        if (now === 'yes') await catchUp(); else await phone.openSettings();
      })()} />
    </Card>
  );
}
