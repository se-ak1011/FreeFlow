import { useIsFocused } from 'expo-router';
import { use, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { Sheet } from '@/components/forms';
import { PinPad } from '@/components/pin-pad';
import { Button, Seen, T } from '@/components/ui';
import { ChoosePin } from '@/features/account/proof';
import { useLive } from '@/lib/data';
import { errorMessage } from '@/lib/errors';
import { success } from '@/lib/haptics';
import { space } from '@/theme';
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

const opens = 'Four digits that others don’t know. The same PIN opens your locked notes, your wallet and your money.';
type OnPin = (pin: string) => Promise<unknown>;

/** Asks for the PIN, or lets someone choose their first. `onPin` does what it was for, and fails if the PIN is wrong. */
export function AskPin({ title, onPin, onClose }: { title: string; onPin: OnPin; onClose: () => void }) {
  const pinned = useLive(['locked-pin'], hasPin);
  const [choosing, setChoosing] = useState(false);
  if (choosing || pinned.data === false) return <NewPin onPin={onPin} onClose={onClose} />;
  return <Sheet title={title} onClose={onClose}><TypePin onPin={onPin} onForgot={() => setChoosing(true)} /></Sheet>;
}

/** The same in a page, or in something that is open already. `about`: what it is for, to someone without one. */
export function PinHere({ about, onPin, instead }: { about: string; onPin: OnPin; instead?: ReactNode }) {
  const pinned = useLive(['locked-pin'], hasPin);
  const [choosing, setChoosing] = useState(false);
  return (
    <View style={{ gap: space.l, paddingTop: space.l }}>
      {pinned.data === false ? (
        <>
          <T>{about}</T>
          <Button icon="lock" label="Choose my PIN" onPress={() => setChoosing(true)} />
          {instead}
        </>
      ) : <TypePin onPin={onPin} onForgot={() => setChoosing(true)} />}
      {choosing ? <NewPin onPin={async (pin) => { await onPin(pin); setChoosing(false); }} onClose={() => setChoosing(false)} /> : null}
    </View>
  );
}

function NewPin({ onPin, onClose }: { onPin: OnPin; onClose: () => void }) {
  const pinned = useLive(['locked-pin'], hasPin);
  return <ChoosePin about={opens} onClose={onClose} onDone={async (pin, proof) => { await setPin(proof, pin); void pinned.refetch(); await onPin(pin); success(); }} />;
}

function TypePin({ onPin, onForgot }: { onPin: OnPin; onForgot: () => void }) {
  return (
    <>
      <T style={{ textAlign: 'center' }}>Type your PIN.</T>
      <PinPad onDone={async (pin) => { try { await onPin(pin); success(); return null; } catch (error) { return errorMessage(error); } }} />
      <Button kind="plain" label="Forgot or change my PIN" onPress={onForgot} />
    </>
  );
}
/** For what needs the PIN later on. */
export const checkPin = (pin: string) => openNotes(pin);
