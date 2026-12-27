import { router } from 'expo-router';
import { useState } from 'react';
import { Field } from '@/components/forms';
import { Button, Screen } from '@/components/ui';
import { signUp } from '@/features/account/api';
import { useAction } from '@/lib/data';

export default function SignUp() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { act, busy } = useAction();
  const submit = () => act(async () => {
    if (await signUp(name, email, password)) router.push({ pathname: '/verify', params: { email: email.trim() } });
  });
  return (
    <Screen title="Create your account">
      <Field label="Your first name" hint="This is what someone you share with sees." value={name} onChangeText={setName} autoComplete="given-name" maxLength={60} />
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" inputMode="email" />
      <Field label="Password" hint="At least 8 characters." value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <Button label="Create account" onPress={submit} busy={busy} disabled={!name.trim() || !email.trim() || password.length < 8} />
    </Screen>
  );
}
