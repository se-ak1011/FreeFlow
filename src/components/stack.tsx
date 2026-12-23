import { Stack } from 'expo-router';
import { Connect } from '@/features/account/connect';
import { useCouple } from '@/features/account/session';
import type { Area } from '@/theme';
import { AccentProvider, useLook } from './ui';

/** Stack for one area of the app: plain header with a back button, in the area's colour. The `root` screen has none. */
export function AreaStack({ area, root }: { area: Area; root: string }) {
  const accent = useLook().accents[area];
  return (
    <AccentProvider value={accent}>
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
    </AccentProvider>
  );
}

/** An area the two of you share, which first needs a space to share. */
export function SharedStack({ area }: { area: Area }) {
  const { relationship } = useCouple();
  const accent = useLook().accents[area];
  return relationship ? <AreaStack area={area} root="index" /> : <AccentProvider value={accent}><Connect /></AccentProvider>;
}
