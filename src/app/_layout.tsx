import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { CourierPrime_400Regular } from '@expo-google-fonts/courier-prime/400Regular';
import { CourierPrime_700Bold } from '@expo-google-fonts/courier-prime/700Bold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Kalam_400Regular } from '@expo-google-fonts/kalam/400Regular';
import { Kalam_700Bold } from '@expo-google-fonts/kalam/700Bold';
import { Lora_600SemiBold } from '@expo-google-fonts/lora/600SemiBold';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular';
import { ShantellSans_400Regular } from '@expo-google-fonts/shantell-sans/400Regular';
import { ShantellSans_600SemiBold } from '@expo-google-fonts/shantell-sans/600SemiBold';
import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular';
import { SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3/600SemiBold';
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
    Caveat_700Bold, CourierPrime_400Regular, CourierPrime_700Bold, Figtree_400Regular, Figtree_600SemiBold, Fredoka_600SemiBold,
    Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Kalam_400Regular, Kalam_700Bold, Lora_600SemiBold, Manrope_400Regular,
    Manrope_700Bold, Nunito_400Regular, Nunito_700Bold, Nunito_800ExtraBold, PatrickHand_400Regular, ShantellSans_400Regular,
    ShantellSans_600SemiBold, SourceSans3_400Regular, SourceSans3_600SemiBold,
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
