import { useState } from 'react';
import { Sheet } from '@/components/forms';
import { PinPad } from '@/components/pin-pad';
import { Button, T } from '@/components/ui';
import { checkProof, ChoosePin, easyPin, ProveIt } from '@/features/account/proof';
import { useSession } from '@/features/account/session';
import { useKidMode } from './mode';

/** After this many wrong tries it takes a break. */
const tries = 5;
const pause = 30_000;

// Kept outside the sheet, so closing it doesn't start the count again.
let wrong = 0;
let until = 0;

/** The way out, for parents. */
export function LeaveSheet({ onClose }: { onClose: () => void }) {
  const { leave, leaveWithoutPin, setPin, hasPin } = useKidMode();
  const { session } = useSession();
  const [forgot, setForgot] = useState(!hasPin);
  if (forgot && easyPin) return <ChoosePin about="Choose a new PIN to leave the kids’ space." onClose={onClose} onDone={async (pin) => { await leaveWithoutPin(); await setPin(pin); }} />;
  if (forgot) {
    return (
      <Sheet title="For parents" onClose={onClose}>
        <T>Show that it is you. After that you can choose a new PIN.</T>
        <ProveIt button="Leave the kids’ space" onDone={async (proof) => { await checkProof(session!.user.email!, proof); await leaveWithoutPin(); }} />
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
