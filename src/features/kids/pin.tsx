import { useState } from 'react';
import { Field, Sheet } from '@/components/forms';
import { PinPad } from '@/components/pin-pad';
import { Button, T } from '@/components/ui';
import { signIn } from '@/features/account/api';
import { useSession } from '@/features/account/session';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { useKidMode } from './mode';

/** After this many wrong tries it takes a break. */
const tries = 5;
const pause = 30_000;

/** Choosing a PIN: twice, so a slip doesn't lock you in. */
export function NewPinSheet({ onDone, onClose }: { onDone: (pin: string) => Promise<void>; onClose: () => void }) {
  const [first, setFirst] = useState<string | null>(null);
  return (
    <Sheet title={first ? 'Once more' : 'Choose a PIN'} onClose={onClose}>
      <T>{first ? 'Type the same four digits again.' : 'Four digits to get back out of the kids’ space. It counts for this phone only.'}</T>
      <PinPad key={first ? 'again' : 'first'} onDone={async (pin) => {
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
      <PinPad onDone={async (pin) => {
        if (Date.now() < until) return 'Too many tries. Wait half a minute.';
        if (await leave(pin)) { wrong = 0; return null; }
        if (++wrong >= tries) { wrong = 0; until = Date.now() + pause; return 'Too many tries. Wait half a minute.'; }
        return 'That isn’t it. Try again.';
      }} />
      <Button kind="plain" label="Forgot the PIN" onPress={() => setForgot(true)} />
    </Sheet>
  );
}
