import { useState } from 'react';
import { Field } from '@/components/forms';
import { Button, Screen, T } from '@/components/ui';
import { connectTablet } from '@/features/account/api';
import { useAction } from '@/lib/data';

/** Signing in without an email or password: a parent makes a code on their own phone. */
export default function Tablet() {
  const [code, setCode] = useState('');
  const { act, busy } = useAction();
  const connect = () => void act(() => connectTablet(code));
  return (
    <Screen title="A child’s tablet">
      <T>On your own phone, open Kids and choose “Their own tablet”. Type the code you see there.</T>
      <Field label="Code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} onSubmitEditing={connect} />
      <Button label="Connect" busy={busy} disabled={code.replace(/[^a-z0-9]/gi, '').length < 8} onPress={connect} />
      <T kind="small">This tablet then opens the kids’ space only: none of your own pages.</T>
    </Screen>
  );
}
