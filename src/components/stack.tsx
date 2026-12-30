import { Stack } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { Connect } from '@/features/account/connect';
import { useCouple } from '@/features/account/session';
import { MoneyGate } from '@/features/locked/money';
import type { Area } from '@/theme';
import { LookContext } from './look';
import { tabs } from './tabs';
import { AccentProvider, Sign, useLook } from './ui';

/** Stack for one area of the app: plain header with a back button, in the area's colour. The `root` screen has none. */
export function AreaStack({ area, root }: { area: Area; root: string }) {
  const everyday = useLook();
  const work = area === 'business' || area === 'tax';
  const look = useMemo(() => (work ? { ...everyday, lettering: everyday.workLettering } : everyday), [everyday, work]);
  const accent = look.accents[area];
  const pages = (
    <Stack
      screenOptions={{
        title: '',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: accent.page },
        headerTintColor: accent.strong,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: accent.page },
      }}
    >
      <Stack.Screen name={root} options={{ headerShown: false }} />
    </Stack>
  );
  const tab = tabs.find((t) => t.area === area);
  return (
    <LookContext value={look}><AccentProvider value={accent}><Sign value={area === 'home' ? null : tab!.icon}>
      {work || area === 'money' ? <View style={{ flex: 1, backgroundColor: accent.page }}><MoneyGate title={tab!.title}>{pages}</MoneyGate></View> : pages}
    </Sign></AccentProvider></LookContext>
  );
}

/** An area the two of you share, which first needs a space to share. */
export function SharedStack({ area }: { area: Area }) {
  const { relationship } = useCouple();
  const accent = useLook().accents[area];
  return relationship ? <AreaStack area={area} root="index" /> : <AccentProvider value={accent}><Connect /></AccentProvider>;
}
