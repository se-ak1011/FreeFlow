import { useState } from 'react';
import { Field } from '@/components/forms';
import { Button, Screen, T } from '@/components/ui';
import { requestReset, setPassword, verifyReset } from '@/features/account/api';
import { useAction } from '@/lib/data';

export default function Reset() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setNew] = useState('');
  const { act, busy } = useAction();

  if (!sent) {
    return (
      <Screen title="Reset your password">
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" inputMode="email" />
        <Button label="Send me a code" busy={busy} disabled={!email.trim()}
          onPress={async () => { if (await act(() => requestReset(email))) setSent(true); }} />
      </Screen>
    );
  }
  return (
    <Screen title="Choose a new password">
      <T>If {email.trim()} has an account, a code is on its way.</T>
      <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} />
      <Field label="New password" hint="At least 8 characters." value={password} onChangeText={setNew} secureTextEntry autoComplete="new-password" />
      <Button label="Save and sign in" busy={busy} disabled={code.trim().length < 6 || password.length < 8}
        onPress={() => act(async () => { await verifyReset(email, code); await setPassword(password); })} />
    </Screen>
  );
}
