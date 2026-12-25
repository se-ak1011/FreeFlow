import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Field } from '@/components/forms';
import { Button, Screen, T } from '@/components/ui';
import { requestCode, signInWithCode } from '@/features/account/api';
import { useAction } from '@/lib/data';
import { notify } from '@/lib/dialogs';

/** For who forgot their password, or doesn't feel like typing it. A phone stays signed in after this. */
export default function Code() {
  const [email, setEmail] = useState(useLocalSearchParams<{ email?: string }>().email ?? '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const { act, busy } = useAction();
  const send = () => act(() => requestCode(email));

  if (!sent) {
    return (
      <Screen title="Sign in with a code">
        <T>We email you a code, and you are in without a password. This phone stays signed in after that.</T>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" inputMode="email" />
        <Button label="Send me a code" busy={busy} disabled={!email.trim()} onPress={async () => { if (await send()) setSent(true); }} />
      </Screen>
    );
  }
  return (
    <Screen title="Check your email">
      <T>If {email.trim()} has an account, a code is on its way. It may be in your spam.</T>
      <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} />
      <Button label="Sign in" busy={busy} disabled={code.trim().length < 6} onPress={() => act(() => signInWithCode(email, code))} />
      <T kind="small">Forgot your password? Choose a new one in Settings once you are in.</T>
      <Button label="Send a new code" kind="plain" disabled={busy} onPress={async () => { if (await send()) notify('A new code is on its way.'); }} />
    </Screen>
  );
}
