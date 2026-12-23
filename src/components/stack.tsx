import { Stack } from 'expo-router';
import { colors, type Accent } from '@/theme';
import { AccentProvider } from './ui';

/** Stack for one area of the app: plain header with a back button, tinted in the area's colour. The `root` screen has none. */
export function AreaStack({ accent, root }: { accent: Accent; root: string }) {
  return (
    <AccentProvider value={accent}>
      <Stack
        screenOptions={{
          title: '',
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: accent.strong,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name={root} options={{ headerShown: false }} />
      </Stack>
    </AccentProvider>
  );
}
