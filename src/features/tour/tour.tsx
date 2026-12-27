import { router, usePathname } from 'expo-router';
import { createContext, use, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/components/look';
import { Button, IconButton, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { Octopus } from '@/features/flow/octopus';
import { useMyTabs } from '@/features/kids/use-tabs';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { boxOf, spotBox } from './spots';
import { inSight, stops, type Box } from './stops';

const Start = createContext<() => void>(() => {});
/** Starts the walk through the app again. */
export const useTour = () => use(Start);

/** The first time someone is on Home, and whenever they ask for it. */
export function TourProvider({ children }: { children: ReactNode }) {
  const { settings, change } = useSettings();
  const { relationship } = useCouple();
  const path = usePathname();
  const [on, setOn] = useState(false);
  const [had, setHad] = useState(false);
  const first = !had && !settings.style.toured && Boolean(relationship) && path === '/home';
  const start = useMemo(() => () => { router.navigate('/home'); setOn(true); }, []);
  // Once it has begun it goes on over other pages.
  if (first && !on) setOn(true);
  const end = () => { setOn(false); setHad(true); router.navigate('/home'); if (!settings.style.toured) void change({ style: { ...settings.style, toured: true } }); };
  return <Start value={start}>{children}{on ? <Walk onEnd={end} /> : null}</Start>;
}

function Walk({ onEnd }: { onEnd: () => void }) {
  const colors = useColors();
  const accent = useAccent();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const { corner, tabs: place, start } = useLook();
  const { partner, settings, kind } = useCouple();
  const tabs = useMyTabs(settings.style.tabOrder);
  const all = stops({ kind, tabs, place, start, partner: partner?.display_name, flow: !settings.style.flow?.off });
  const [at, setAt] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const root = useRef<ComponentRef<typeof View>>(null);
  const stop = all[Math.min(at, all.length - 1)];
  const { path, spot } = stop;
  const { width, height } = screen;

  useEffect(() => { router.navigate(path); }, [path]);
  useEffect(() => {
    let gone = false;
    // The page may still be coming in, or growing while it loads.
    const look = async () => {
      const [found, own] = await Promise.all([spot ? spotBox(spot) : null, root.current ? boxOf(root.current) : null]);
      if (!gone) setBox(found && inSight({ ...found, x: found.x - (own?.x ?? 0), y: found.y - (own?.y ?? 0) }, { width, height }));
    };
    const timers = [50, 350, 900, 1800].map((ms) => setTimeout(() => void look(), ms));
    return () => { gone = true; timers.forEach(clearTimeout); };
  }, [spot, at, width, height]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { onEnd(); return true; });
    return () => back.remove();
  }, [onEnd]);

  const go = (to: number) => { tick(); setBox(null); setAt(to); };
  const fork = all.findIndex((s) => s.fork);
  const last = at === all.length - 1;
  // Counts to the end of the part someone is in, so that it never looks endless.
  const part = at <= fork ? { from: 0, to: fork } : { from: fork + 1, to: all.length - 1 };
  // Wherever there is more room.
  const above = box ? box.y > height - box.y - box.height : false;
  const shade = { position: 'absolute' as const, backgroundColor: spot ? 'rgba(0, 0, 0, 0.66)' : 'rgba(0, 0, 0, 0.45)' };
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={[StyleSheet.absoluteFill, { zIndex: 50 }]} accessibilityViewIsModal>
      <View ref={root} collapsable={false} style={StyleSheet.absoluteFill}>
        {box ? (
          <>
            <View style={[shade, { left: 0, right: 0, top: 0, height: box.y }]} />
            <View style={[shade, { left: 0, right: 0, top: box.y + box.height, bottom: 0 }]} />
            <View style={[shade, { left: 0, top: box.y, width: box.x, height: box.height }]} />
            <View style={[shade, { left: box.x + box.width, right: 0, top: box.y, height: box.height }]} />
            {/* Also keeps taps away from what it points at. */}
            <View testID="spot" style={{ position: 'absolute', left: box.x, top: box.y, width: box.width, height: box.height, borderWidth: 3, borderColor: accent.strong, borderRadius: Math.min(corner, box.height / 2) }} />
          </>
        ) : <View style={[shade, StyleSheet.absoluteFill]} />}
      </View>
      <Animated.View layout={LinearTransition.duration(220)} accessibilityRole="alert"
        style={[styles.card, { backgroundColor: colors.surface, borderColor: accent.strong, borderRadius: corner },
          above ? { bottom: Math.max(height - box!.y + 12, insets.bottom + 12) } : box && height - box.y - box.height > 240 ? { top: box.y + box.height + 12 } : { bottom: insets.bottom + (box ? 12 : 84) }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <Octopus size={34} color={accent.strong} eyes={colors.surface} />
          <T kind="heading" size={20} style={{ flex: 1 }}>{stop.title}</T>
          <IconButton name="x" label="Stop the walk" color={colors.muted} onPress={onEnd} />
        </View>
        <T>{stop.text}</T>
        <View style={styles.foot}>
          <View accessible accessibilityLabel={`${at - part.from + 1} of ${part.to - part.from + 1}`} style={styles.dots}>
            {Array.from({ length: part.to - part.from + 1 }, (_, i) => <View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i <= at - part.from ? accent.strong : colors.line }} />)}
          </View>
          {at === 0 ? <Button small kind="plain" label="Not now" onPress={onEnd} /> : stop.fork ? <Button small kind="plain" label="I’m good" onPress={onEnd} /> : <Button small kind="plain" label="Back" onPress={() => go(at - 1)} />}
          <Button small label={last ? 'Done' : at === 0 ? 'Show me' : stop.fork ? 'Look inside' : 'Next'} onPress={() => (last ? onEnd() : go(at + 1))} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', left: 14, right: 14, maxWidth: 560, marginHorizontal: 'auto', padding: space.l, gap: space.m, borderWidth: 1.5 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  dots: { flex: 1, minWidth: 60, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
});
