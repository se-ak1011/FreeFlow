import { Andika_400Regular } from '@expo-google-fonts/andika/400Regular';
import { Andika_700Bold } from '@expo-google-fonts/andika/700Bold';
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible/700Bold';
import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { CourierPrime_400Regular } from '@expo-google-fonts/courier-prime/400Regular';
import { CourierPrime_700Bold } from '@expo-google-fonts/courier-prime/700Bold';
import { Delius_400Regular } from '@expo-google-fonts/delius/400Regular';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { FingerPaint_400Regular } from '@expo-google-fonts/finger-paint/400Regular';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { GochiHand_400Regular } from '@expo-google-fonts/gochi-hand/400Regular';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Kalam_400Regular } from '@expo-google-fonts/kalam/400Regular';
import { Kalam_700Bold } from '@expo-google-fonts/kalam/700Bold';
import { Lexend_400Regular } from '@expo-google-fonts/lexend/400Regular';
import { Lexend_600SemiBold } from '@expo-google-fonts/lexend/600SemiBold';
import { Lora_600SemiBold } from '@expo-google-fonts/lora/600SemiBold';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display/700Bold';
import { Quicksand_500Medium } from '@expo-google-fonts/quicksand/500Medium';
import { Quicksand_700Bold } from '@expo-google-fonts/quicksand/700Bold';
import { RubikDirt_400Regular } from '@expo-google-fonts/rubik-dirt/400Regular';
import { RubikMarkerHatch_400Regular } from '@expo-google-fonts/rubik-marker-hatch/400Regular';
import { ShantellSans_400Regular } from '@expo-google-fonts/shantell-sans/400Regular';
import { ShantellSans_600SemiBold } from '@expo-google-fonts/shantell-sans/600SemiBold';
import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular';
import { SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3/600SemiBold';
import { SpaceGrotesk_400Regular } from '@expo-google-fonts/space-grotesk/400Regular';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Screen, T, useLook } from '@/components/ui';
import { SessionProvider, useSession } from '@/features/account/session';
import { useClockwork } from '@/features/clock/store';
import { forgetReminders } from '@/features/reminders/store';
import { queryClient } from '@/lib/data';
import { isConfigured } from '@/lib/supabase';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Andika_400Regular, Andika_700Bold, AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold, Baloo2_700Bold,
    Caveat_700Bold, CourierPrime_400Regular, CourierPrime_700Bold, Delius_400Regular, Figtree_400Regular, Figtree_600SemiBold,
    Fredoka_600SemiBold, GochiHand_400Regular, Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Kalam_400Regular,
    Kalam_700Bold, Lexend_400Regular, Lexend_600SemiBold, Lora_600SemiBold, Manrope_400Regular, Manrope_700Bold,
    Nunito_400Regular, Nunito_700Bold, Nunito_800ExtraBold, PatrickHand_400Regular, PlayfairDisplay_700Bold, Quicksand_500Medium,
    Quicksand_700Bold, ShantellSans_400Regular, ShantellSans_600SemiBold, SourceSans3_400Regular, SourceSans3_600SemiBold,
    SpaceGrotesk_400Regular, SpaceGrotesk_700Bold, FingerPaint_400Regular, RubikDirt_400Regular, RubikMarkerHatch_400Regular,
  });
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <StatusBar style="light" />
        <Navigator fontsReady={fontsLoaded || Boolean(fontError)} />
      </SessionProvider>
    </QueryClientProvider>
  );
}

function Navigator({ fontsReady }: { fontsReady: boolean }) {
  const { session, ready } = useSession();
  const { home } = useLook().accents;
  useClockwork();
  useEffect(() => { if (ready && !session) forgetReminders(); }, [ready, session]);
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
