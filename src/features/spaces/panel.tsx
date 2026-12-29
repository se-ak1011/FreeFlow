import { createContext, useCallback, useEffect, useState, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { AddsBelow } from '@/components/board';
import { useColors } from '@/components/look';
import { Cell, Crest, crestHeight } from '@/components/organic';
import { AccentProvider, Icon, IconButton, Seen, T, useLook, type IconName } from '@/components/ui';
import { useAddLine } from '@/features/add/add-line';
import type { Aim } from '@/features/add/sort';
import { tick } from '@/lib/haptics';
import { space, type Accent } from '@/theme';

export interface Opened { id: string; title: string; icon: IconName; accent: Accent; node: ReactNode; /** What the line at the bottom adds. Without it there is none: it has a way to add of its own. */ aim?: Aim }

/** Opens one of these over Home. */
export const Over = createContext<(what: Opened) => void>(() => {});

/** Home, whichever way it looks, with what opens over it. */
export function WithPanels({ children }: { children: ReactNode }) {
  const [over, setOver] = useState<{ all: Opened[]; id: string | null }>({ all: [], id: null });
  const show = useCallback((next: Opened) => setOver(({ all }) => ({ all: [...all.filter((o) => o.id !== next.id), next], id: next.id })), []);
  const shut = useCallback(() => setOver(({ all }) => ({ all, id: null })), []);
  return <Over value={show}><View style={{ flex: 1 }}>{children}{over.all.map((o) => <Panel key={o.id} of={o} shown={o.id === over.id} onClose={shut} />)}</View></Over>;
}

/** One space over Home: what is in it, open already, and a line to add to it at the bottom, under the thumb. */
function Panel({ of, shown, onClose }: { of: Opened; /** Closed ones stay alive, to keep half a sentence. */ shown: boolean; onClose: () => void }) {
  const colors = useColors();
  const { mode } = useLook();
  const { title, icon, accent, node, aim } = of;
  useEffect(() => { if (!shown) return; const back = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; }); return () => back.remove(); }, [shown, onClose]);
  return (
    <View style={[StyleSheet.absoluteFill, !shown && { display: 'none' }]} testID={shown ? 'panel' : undefined}>
      <Animated.View entering={FadeIn.duration(160)} style={[StyleSheet.absoluteFill, { backgroundColor: mode === 'dark' ? 'rgba(0, 0, 0, 0.72)' : 'rgba(27, 18, 48, 0.45)' }]}>
        <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none" style={styles.frame}>
        <Animated.View entering={SlideInDown.duration(220)} style={[styles.panel, { backgroundColor: accent.sheet }]}>
          <Crest color={accent.sheet} />
          <AccentProvider value={accent}>
            <View style={styles.head}>
              <View style={{ marginTop: -52 }}><Cell width={66} fill={accent.piece} line={accent.rim}><Icon name={icon} size={28} color={accent.mark} /></Cell></View>
              <T kind="heading" size={24} accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>{title}</T>
              <IconButton name="x" label={`Fold up ${title}`} color={colors.muted} onPress={() => { tick(); onClose(); }} />
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.l, paddingBottom: space.l }}>
              <Seen value={shown}><AddsBelow value>{node}</AddsBelow></Seen>
            </ScrollView>
            {aim ? <Adding key={of.id} aim={aim} /> : <View style={{ height: 24 }} />}
          </AccentProvider>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Adding({ aim }: { aim: Aim }) {
  // The button of Home stands out above the bar.
  const under = useLook().tabs === 'home' ? 26 : space.m;
  const { line, sheet } = useAddLine(aim, { quiet: true });
  return <View style={[styles.add, { paddingBottom: under }]}>{line}{sheet}</View>;
}

const styles = StyleSheet.create({
  frame: { flex: 1, justifyContent: 'flex-end', paddingTop: 74 + crestHeight },
  panel: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.s + 2, paddingLeft: space.l, paddingRight: space.s, minHeight: 58 },
  add: { paddingHorizontal: space.m, paddingTop: space.m },
});
