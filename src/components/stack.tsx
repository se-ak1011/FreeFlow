import { Stack } from 'expo-router';
import { colors, type Accent } from '@/theme';
import { AccentProvider } from './ui';

/** Stack for one area of the app: plain header with a back button, tinted in the area's colour. */
export function AreaStack({ accent }: { accent: Accent }) {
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
      />
    </AccentProvider>
  );
}
