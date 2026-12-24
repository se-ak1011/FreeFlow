import { Stack } from 'expo-router';
import { useMemo } from 'react';
import { LookContext } from '@/components/look';
import { AccentProvider, Button, Screen, T } from '@/components/ui';
import { signOut } from '@/features/account/api';
import { useCoupleQuery } from '@/features/account/session';
import { QuickNoteButton } from '@/features/notes/quick-note';
import { errorMessage } from '@/lib/errors';
import { makeLook } from '@/theme';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  const { data, error, refetch } = useCoupleQuery();
  const settings = data?.settings;
  const look = useMemo(() => makeLook(settings), [settings]);
  if (!data) {
    return error ? (
      <Screen>
        <T kind="title" style={{ marginTop: 80 }}>Free-Flow couldn’t load</T>
        <T>{errorMessage(error)}</T>
        <Button label="Try again" onPress={() => void refetch()} />
        <Button label="Sign out" kind="plain" onPress={() => void signOut()} />
      </Screen>
    ) : null;
  }
  const { home } = look.accents;
  const plainHeader = {
    headerShown: true, title: '', headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' as const,
    headerStyle: { backgroundColor: home.page }, contentStyle: { backgroundColor: home.page }, headerTintColor: home.strong,
  };
  return (
    <LookContext value={look}>
      <AccentProvider value={home}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: home.page } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="account" options={{ ...plainHeader, headerTitle: () => <T kind="heading" size={20}>Settings</T> }} />
          <Stack.Screen name="notes" options={plainHeader} />
          <Stack.Screen name="look" options={{ ...plainHeader, headerTitle: () => <T kind="heading" size={20}>Make it yours</T> }} />
        </Stack>
        <QuickNoteButton />
      </AccentProvider>
    </LookContext>
  );
}
