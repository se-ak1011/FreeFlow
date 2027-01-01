import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect, useMemo, type ReactNode } from 'react';
import { Appearance, Platform, View } from 'react-native';
import { LookContext } from '@/components/look';
import { AccentProvider, Button, Screen, T } from '@/components/ui';
import { signOut } from '@/features/account/api';
import { accountGone, useMine, useCoupleQuery } from '@/features/account/session';
import { BusyProvider } from '@/features/busy/provider';
import { BusinessChoice } from '@/features/business/choice';
import { Ringing } from '@/features/clock/ringing';
import { GoodMorning } from '@/features/day/good-morning';
import { FlowButton } from '@/features/flow/chat';
import { FinishTasks } from '@/features/home/finish';
import { KidModeProvider, useKidMode } from '@/features/kids/mode';
import { KidSpace } from '@/features/kids/space';
import { MoneyKeeper } from '@/features/locked/money';
import { QuickNoteButton } from '@/features/notes/quick-note';
import { Stickies } from '@/features/us/stickies';
import { NudgeKeeper } from '@/features/reminders/nudges';
import { ReminderKeeper } from '@/features/reminders/store';
import { TourProvider } from '@/features/tour/tour';
import { refresh } from '@/lib/data';
import { errorMessage } from '@/lib/errors';
import { useOtherPhones } from '@/lib/live';
import { Lock } from '@/components/premium';
import { makeLook } from '@/theme';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  const { data, error, refetch } = useCoupleQuery();
  const settings = data?.settings;
  const look = useMemo(() => makeLook(settings), [settings]);
  const { mode } = look;
  // The phone's own parts, such as the keyboard and questions, follow along.
  useEffect(() => { if (Platform.OS !== 'web') Appearance.setColorScheme(mode); }, [mode]);
  // What only a housemate has, such as a child's tablet, has a line of its own.
  const apart = Boolean(data?.own && data.own.id !== data.relationship?.id);
  useOtherPhones(data?.tablet?.relationship_id ?? data?.relationship?.id, () => void refresh(), !apart);
  useOtherPhones(apart ? data?.own?.id : undefined, () => void refresh());
  if (error?.message === accountGone) return <Gone />;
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
  const { relationship, tablet } = data;
  if (tablet) return <KidSpace childId={tablet.child_id} relationshipId={tablet.relationship_id} own />;
  const { home } = look.accents;
  const plainHeader = {
    headerShown: true, title: '', headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' as const,
    headerStyle: { backgroundColor: home.page }, contentStyle: { backgroundColor: home.page }, headerTintColor: home.strong,
  };
  const MayBeBusy = relationship ? BusyProvider : Fragment;
  const pages = (
    <LookContext value={look}>
      <AccentProvider value={home}><BusinessChoice><TourProvider>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <NavigationBar style={mode === 'dark' ? 'light' : 'dark'} />
        <FinishTasks><MayBeBusy><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: home.page } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="account" options={{ ...plainHeader, headerTitle: () => <T kind="heading" size={20}>Settings</T> }} />
          <Stack.Screen name="notes" options={plainHeader} />
          <Stack.Screen name="locked" options={plainHeader} />
          <Stack.Screen name="wallet" options={plainHeader} />
          <Stack.Screen name="clock" options={plainHeader} />
          <Stack.Screen name="games/index" options={plainHeader} />
          <Stack.Screen name="games/[game]" options={plainHeader} />
          <Stack.Screen name="day" options={plainHeader} />
          <Stack.Screen name="routine" options={plainHeader} />
          <Stack.Screen name="reminders" options={plainHeader} />
          <Stack.Screen name="papers" options={plainHeader} />
          <Stack.Screen name="kids-setup" options={plainHeader} />
          <Stack.Screen name="about" options={plainHeader} />
          <Stack.Screen name="personal" options={{ ...plainHeader, headerTitle: () => <T kind="heading" size={20}>Personalised</T>, headerRight: () => <View style={{ marginRight: 20 }}><Lock color={home.strong} /></View> }} />
          <Stack.Screen name="habits" options={{ ...plainHeader, headerTitle: () => <T kind="heading" size={20}>How it works</T> }} />
          <Stack.Screen name="look" options={{ ...plainHeader, headerTitle: () => <T kind="heading" size={20}>Make it yours</T> }} />
        </Stack></MayBeBusy></FinishTasks>
        <QuickNoteButton />
        {relationship ? <FlowButton /> : null}
        {relationship?.kind === 'couple' ? <Stickies /> : null}
        {relationship ? <GoodMorning /> : null}
        <Ringing />
        <MoneyKeeper />
        {relationship ? <ReminderKeeper /> : null}
        {relationship ? <NudgeKeeper me={data.me.id} /> : null}
      </TourProvider></BusinessChoice></AccentProvider>
    </LookContext>
  );
  return <KidModeProvider>{relationship ? <ForKids>{pages}</ForKids> : pages}</KidModeProvider>;
}

/** In a child's hands there are no other pages, so no link or button can lead to them. */
function ForKids({ children }: { children: ReactNode }) {
  const { child } = useKidMode();
  const { relationshipId } = useMine();
  return child ? <KidSpace childId={child} relationshipId={relationshipId} /> : children;
}

/** Without its account, such as a child's tablet that a parent disconnected, the app goes back to the start. */
function Gone() {
  useEffect(() => { void signOut(); }, []);
  return null;
}
