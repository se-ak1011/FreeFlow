import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular';
import { ShantellSans_400Regular } from '@expo-google-fonts/shantell-sans/400Regular';
import { ShantellSans_600SemiBold } from '@expo-google-fonts/shantell-sans/600SemiBold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Screen, T, useLook } from '@/components/ui';
import { SessionProvider, useSession } from '@/features/account/session';
import { queryClient } from '@/lib/data';
import { isConfigured } from '@/lib/supabase';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Caveat_700Bold, ShantellSans_400Regular, ShantellSans_600SemiBold, PatrickHand_400Regular, Fredoka_600SemiBold, Figtree_400Regular, Figtree_600SemiBold,
  });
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
  const { home } = useLook().accents;
  const show = fontsReady && ready;
  useEffect(() => {
    if (show) SplashScreen.hide();
  }, [show]);
  if (!show) return null;

  if (!isConfigured) {
    return (
      <Screen>
        <T kind="title" style={{ marginTop: 80 }}>Almost there</T>
        <T>Free-Flow needs a Supabase project. Copy .env.example to .env.local, fill in both values and restart the dev server.</T>
      </Screen>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: home.page } }}>
      <Stack.Protected guard={Boolean(session)}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
