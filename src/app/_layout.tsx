import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader/500Medium';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Screen, T } from '@/components/ui';
import { SessionProvider, useSession } from '@/features/account/session';
import { queryClient } from '@/lib/data';
import { isConfigured } from '@/lib/supabase';
import { colors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Newsreader_500Medium, Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold });
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <StatusBar style="dark" />
        <Navigator fontsReady={fontsLoaded || Boolean(fontError)} />
      </SessionProvider>
    </QueryClientProvider>
  );
}

function Navigator({ fontsReady }: { fontsReady: boolean }) {
  const { session, ready } = useSession();
  const show = fontsReady && ready;
  useEffect(() => {
    if (show) SplashScreen.hide();
  }, [show]);
  if (!show) return null;

  if (!isConfigured) {
    return (
      <Screen>
        <T kind="title" style={{ marginTop: 80 }}>Almost there</T>
        <T>FreeFlow needs a Supabase project. Copy .env.example to .env.local, fill in both values and restart the dev server.</T>
      </Screen>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={Boolean(session)}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
