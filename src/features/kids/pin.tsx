import { useState } from 'react';
import { View } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { signIn } from '@/features/account/api';
import { useSession } from '@/features/account/session';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { tick } from '@/lib/haptics';
import { useKidMode } from './mode';

const length = 4;
/** After this many wrong tries it takes a break. */
const tries = 5;
const pause = 30_000;

/** Four digits. `onDone` answers what to say if they are not right. */
function Pad({ onDone }: { onDone: (pin: string) => Promise<string | null> }) {
  const colors = useColors();
  const accent = useAccent();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const press = async (key: string) => {
    tick();
    if (key === 'back') return setPin(pin.slice(0, -1));
    if (pin.length >= length) return;
    const next = pin + key;
    setPin(next);
    setMessage('');
    if (next.length < length) return;
    const wrong = await onDone(next);
    setPin('');
    setMessage(wrong ?? '');
  };
  return (
    <View style={{ gap: 16, alignItems: 'center' }}>
      <View accessible accessibilityLabel={`${pin.length} of ${length} digits`} style={{ flexDirection: 'row', gap: 16 }}>
        {Array.from({ length }, (_, i) => <View key={i} style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: accent.strong, backgroundColor: i < pin.length ? accent.strong : 'transparent' }} />)}
      </View>
      {message ? <T color={colors.danger} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{message}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 264, gap: 12 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'].map((key, i) => key ? (
          <Press key={key} accessibilityRole="button" accessibilityLabel={key === 'back' ? 'Delete a digit' : key} onPress={() => void press(key)}
            style={{ width: 80, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: accent.soft }}>
            {key === 'back' ? <Icon name="delete" size={22} color={accent.strong} /> : <T kind="heading" size={24} accessibilityRole="text">{key}</T>}
          </Press>
        ) : <View key={i} style={{ width: 80 }} />)}
      </View>
    </View>
  );
}

/** Choosing a PIN: twice, so a slip doesn't lock you in. */
export function NewPinSheet({ onDone, onClose }: { onDone: (pin: string) => Promise<void>; onClose: () => void }) {
  const [first, setFirst] = useState<string | null>(null);
  return (
    <Sheet title={first ? 'Once more' : 'Choose a PIN'} onClose={onClose}>
      <T>{first ? 'Type the same four digits again.' : 'Four digits to get back out of the kids’ space. It counts for this phone only.'}</T>
      <Pad key={first ? 'again' : 'first'} onDone={async (pin) => {
        if (!first) { setFirst(pin); return null; }
        if (pin !== first) { setFirst(null); notify('Those weren’t the same. Choose your PIN again.'); return null; }
        await onDone(pin);
        return null;
      }} />
    </Sheet>
  );
}

// Kept outside the sheet, so closing it doesn't start the count again.
let wrong = 0;
let until = 0;

/** The way out, for parents. */
export function LeaveSheet({ onClose }: { onClose: () => void }) {
  const { leave, leaveWithoutPin, hasPin } = useKidMode();
  const { session } = useSession();
  const [forgot, setForgot] = useState(!hasPin);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    try {
      await signIn(session!.user.email!, password);
      await leaveWithoutPin();
    } catch (error) {
      notify(errorMessage(error));
      setBusy(false);
    }
  };
  if (forgot) {
    return (
      <Sheet title="For parents" onClose={onClose}>
        <T>Type the password of your Free-Flow account. After that you can choose a new PIN.</T>
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
        <Button label="Leave the kids’ space" busy={busy} disabled={!password} onPress={() => void check()} />
      </Sheet>
    );
  }
  return (
    <Sheet title="For parents" onClose={onClose}>
      <T style={{ textAlign: 'center' }}>Type your PIN to leave the kids’ space.</T>
      <Pad onDone={async (pin) => {
        if (Date.now() < until) return 'Too many tries. Wait half a minute.';
        if (await leave(pin)) { wrong = 0; return null; }
        if (++wrong >= tries) { wrong = 0; until = Date.now() + pause; return 'Too many tries. Wait half a minute.'; }
        return 'That isn’t it. Try again.';
      }} />
      <Button kind="plain" label="Forgot the PIN" onPress={() => setForgot(true)} />
    </Sheet>
  );
}
