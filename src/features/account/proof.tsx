import { useState } from 'react';
import { View } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { PinPad } from '@/components/pin-pad';
import { Button, T } from '@/components/ui';
import { requestCode, signIn, signInWithCode } from '@/features/account/api';
import { useSession } from '@/features/account/session';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { space } from '@/theme';

/** FOR TESTING ONLY: a PIN is typed twice and that's it. Before the app is public this goes to false, and `choose_pin` in the database is closed. */
export const easyPin = true as boolean;

/** How someone showed that it is them. `easy`: nobody asked. */
export type Proof = { password: string } | 'code' | 'easy';
type Done = (proof: Proof) => Promise<unknown>;

/** A code from their email, or their password: more than a phone that lies around. */
export function ProveIt({ button, onDone }: { button: string; onDone: Done }) {
  const email = useSession().session?.user.email ?? '';
  const [way, setWay] = useState<'ask' | 'code' | 'password'>('ask');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const go = (next: typeof way) => { setText(''); setWay(next); };
  const run = async (change: () => Promise<unknown>) => {
    setBusy(true);
    try { await change(); } catch (error) { notify(errorMessage(error)); }
    setBusy(false);
  };
  const send = () => run(async () => { await requestCode(email); go('code'); });
  if (way === 'ask') {
    return (
      <View style={{ gap: space.s }}>
        <Button label="Email me a code" icon="mail" busy={busy} onPress={() => void send()} />
        <Button kind="plain" label="Use my password instead" onPress={() => go('password')} />
      </View>
    );
  }
  if (way === 'code') {
    return (
      <View style={{ gap: space.l }}>
        <T>A code is on its way to {email}. It may be in your spam.</T>
        <Field label="Code" value={text} onChangeText={setText} keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} />
        <Button label={button} busy={busy} disabled={text.trim().length < 6} onPress={() => void run(async () => { await signInWithCode(email, text); await onDone('code'); })} />
        <Button kind="plain" label="Try another way" onPress={() => go('ask')} />
      </View>
    );
  }
  return (
    <View style={{ gap: space.l }}>
      <Field label="Password" value={text} onChangeText={setText} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
      <Button label={button} busy={busy} disabled={!text} onPress={() => void run(() => onDone({ password: text }))} />
      <Button kind="plain" label="Try another way" onPress={() => go('ask')} />
    </View>
  );
}

/** For who has nothing else that checks the password. */
export const checkProof = async (email: string, proof: Proof) => { if (typeof proof === 'object') await signIn(email, proof.password); };

/** Choosing a PIN: twice, so a slip doesn't lock you out, and then a proof that it is you, unless that is off for now. */
export function ChoosePin({ about, onDone, onClose }: { about: string; onDone: (pin: string, proof: Proof) => Promise<unknown>; onClose: () => void }) {
  const [first, setFirst] = useState('');
  const [pin, setPin] = useState('');
  if (pin) {
    return (
      <Sheet title="Is it you?" onClose={onClose}>
        <T>You only need this when you choose a PIN.</T>
        <ProveIt button="Use this PIN" onDone={(proof) => onDone(pin, proof)} />
      </Sheet>
    );
  }
  return (
    <Sheet title={first ? 'Once more' : 'Choose a PIN'} onClose={onClose}>
      <T>{first ? 'Type the same four digits again.' : about}</T>
      <PinPad key={first ? 'again' : 'first'} onDone={async (next) => {
        if (!first) setFirst(next);
        else if (next === first && !easyPin) setPin(next);
        else if (next === first) { try { await onDone(next, 'easy'); } catch (error) { return errorMessage(error); } }
        else { setFirst(''); notify('Those weren’t the same. Choose your PIN again.'); }
        return null;
      }} />
    </Sheet>
  );
}
