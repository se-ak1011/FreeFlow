import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Field } from '@/components/forms';
import { Button, Screen, T } from '@/components/ui';
import { resendSignUp, verifySignUp } from '@/features/account/api';
import { useAction } from '@/lib/data';
import { notify } from '@/lib/dialogs';

export default function Verify() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const verify = useAction();
  const resend = useAction();
  return (
    <Screen title="Check your email">
      <T>We sent a code to {email}. Enter it here to confirm your account.</T>
      <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} />
      <Button label="Confirm" busy={verify.busy} disabled={code.trim().length < 6} onPress={() => verify.act(() => verifySignUp(email, code))} />
      <Button label="Send a new code" kind="plain" busy={resend.busy}
        onPress={async () => { if (await resend.act(() => resendSignUp(email))) notify('A new code is on its way.'); }} />
    </Screen>
  );
}
