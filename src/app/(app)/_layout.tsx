import { Stack } from 'expo-router';
import { Button, Screen, T } from '@/components/ui';
import { signOut } from '@/features/account/api';
import { useCoupleQuery } from '@/features/account/session';
import { QuickNoteButton } from '@/features/notes/quick-note';
import { errorMessage } from '@/lib/errors';
import { accents, colors } from '@/theme';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  const { data, error, refetch } = useCoupleQuery();
  if (!data) {
    return error ? (
      <Screen>
        <T kind="title" style={{ marginTop: 80 }}>FreeFlow couldn’t load</T>
        <T>{errorMessage(error)}</T>
        <Button label="Try again" onPress={() => void refetch()} />
        <Button label="Sign out" kind="plain" onPress={() => void signOut()} />
      </Screen>
    ) : null;
  }
  const plainHeader = {
    headerShown: true, title: '', headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' as const,
    headerStyle: { backgroundColor: accents.home.page }, contentStyle: { backgroundColor: accents.home.page }, headerTintColor: accents.home.strong,
  };
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="account" options={plainHeader} />
        <Stack.Screen name="notes" options={plainHeader} />
      </Stack>
      <QuickNoteButton />
    </>
  );
}
