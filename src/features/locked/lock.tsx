import { useIsFocused } from 'expo-router';
import { use, useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Sheet } from '@/components/forms';
import { PinPad } from '@/components/pin-pad';
import { Button, Seen, T } from '@/components/ui';
import { ChoosePin } from '@/features/account/proof';
import { useLive } from '@/lib/data';
import { errorMessage } from '@/lib/errors';
import { success } from '@/lib/haptics';
import { hasPin, openNotes, setPin } from './api';

/** Long enough to fetch a code from another app, short enough for a phone left on the table. */
const away = 60_000;

/** Locks when the page is left or folded up on Home, or after a minute in another app. Answers whether to cover the page, which keeps it out of the overview of open apps. */
export function useAutoLock(open: boolean, lock: () => void) {
  const [covered, setCovered] = useState(false);
  const left = useRef(0);
  const seen = use(Seen);
  const close = useEffectEvent(lock);
  useEffect(() => { if (!seen && open) close(); }, [seen, open]);
  const focused = useIsFocused();
  useEffect(() => { if (!focused && open) close(); }, [focused, open]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      setCovered(state !== 'active');
      if (state !== 'active') left.current ||= Date.now();
      else {
        if (left.current && Date.now() - left.current > away) close();
        left.current = 0;
      }
    });
    return () => listener.remove();
  }, []);
  return covered;
}

/** Asks for the PIN, or lets someone choose their first. `onPin` does what it was for, and fails if the PIN is wrong. */
export function AskPin({ title, onPin, onClose }: { title: string; onPin: (pin: string) => Promise<unknown>; onClose: () => void }) {
  const pinned = useLive(['locked-pin'], hasPin);
  const [choosing, setChoosing] = useState(false);
  if (choosing || pinned.data === false) {
    return <ChoosePin about="Four digits that others don’t know. The same PIN opens your locked notes and your wallet." onClose={onClose}
      onDone={async (pin, proof) => { await setPin(proof, pin); void pinned.refetch(); await onPin(pin); success(); }} />;
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <T style={{ textAlign: 'center' }}>Type your PIN.</T>
      <PinPad onDone={async (pin) => { try { await onPin(pin); success(); return null; } catch (error) { return errorMessage(error); } }} />
      <Button kind="plain" label="Forgot or change my PIN" onPress={() => setChoosing(true)} />
    </Sheet>
  );
}
/** For what needs the PIN later on. */
export const checkPin = (pin: string) => openNotes(pin);
