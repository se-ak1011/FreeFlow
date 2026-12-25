import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Screen, T } from '@/components/ui';
import { signIn } from '@/features/account/api';
import { useAction } from '@/lib/data';
import { space } from '@/theme';

export default function SignIn() {
  const colors = useColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { act, busy } = useAction();
  const submit = () => act(async () => {
    try {
      await signIn(email, password);
    } catch (error) {
      if ((error as { code?: string }).code !== 'email_not_confirmed') throw error;
      router.push({ pathname: '/verify', params: { email: email.trim() } });
    }
  });
  return (
    <Screen root>
      <View style={{ gap: space.s, marginTop: space.xl }}>
        <T kind="title" size={44}>Free-Flow</T>
        <T color={colors.muted}>Run your home, understand each other, and keep a space of your own.</T>
      </View>
      <View style={{ gap: space.l }}>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" inputMode="email" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={submit} />
        <Button label="Sign in" onPress={submit} busy={busy} disabled={!email.trim() || !password} />
        <Button label="Forgot it? Sign in with a code" kind="plain" onPress={() => router.push({ pathname: '/code', params: { email: email.trim() } })} />
      </View>
      <View style={{ gap: space.m }}>
        <T color={colors.muted} style={{ textAlign: 'center' }}>New here? Each partner makes their own account.</T>
        <Button label="Create an account" kind="soft" onPress={() => router.push('/sign-up')} />
        <Button label="This is a child’s tablet" kind="plain" onPress={() => router.push('/tablet')} />
      </View>
    </Screen>
  );
}
