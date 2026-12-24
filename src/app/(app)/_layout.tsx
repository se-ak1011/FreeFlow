import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';
import { LookContext } from '@/components/look';
import { AccentProvider, Button, Screen, T } from '@/components/ui';
import { signOut } from '@/features/account/api';
import { useCoupleQuery } from '@/features/account/session';
import { FinishTasks } from '@/features/home/finish';
import { KidModeProvider, useKidMode } from '@/features/kids/mode';
import { KidSpace } from '@/features/kids/space';
import { QuickNoteButton } from '@/features/notes/quick-note';
import { errorMessage } from '@/lib/errors';
import { makeLook } from '@/theme';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  const { data, error, refetch } = useCoupleQuery();
  const settings = data?.settings;
  const look = useMemo(() => makeLook(settings), [settings]);
  const { mode } = look;
  // The phone's own parts, such as the keyboard and questions, follow along.
  useEffect(() => { if (Platform.OS !== 'web') Appearance.setColorScheme(mode); }, [mode]);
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
  const { relationship } = data;
  const { home } = look.accents;
  const plainHeader = {
    headerShown: true, title: '', headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' as const,
    headerStyle: { backgroundColor: home.page }, contentStyle: { backgroundColor: home.page }, headerTintColor: home.strong,
  };
  const pages = (
    <LookContext value={look}>
      <AccentProvider value={home}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <NavigationBar style={mode === 'dark' ? 'light' : 'dark'} />
        <FinishTasks><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: home.page } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="account" options={{ ...plainHeader, headerTitle: () => <T kind="heading" size={20}>Settings</T> }} />
          <Stack.Screen name="notes" options={plainHeader} />
          <Stack.Screen name="kids" options={plainHeader} />
          <Stack.Screen name="look" options={{ ...plainHeader, headerTitle: () => <T kind="heading" size={20}>Make it yours</T> }} />
        </Stack></FinishTasks>
        <QuickNoteButton />
      </AccentProvider>
    </LookContext>
  );
  return <KidModeProvider>{relationship ? <ForKids>{pages}</ForKids> : pages}</KidModeProvider>;
}

/** In a child's hands there are no other pages, so no link or button can lead to them. */
function ForKids({ children }: { children: ReactNode }) {
  const { child } = useKidMode();
  return child ? <KidSpace childId={child} /> : children;
}
