import { createContext, useEffect, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { AddsBelow } from '@/components/board';
import { useColors } from '@/components/look';
import { Cell, Crest, crestHeight } from '@/components/organic';
import { AccentProvider, Icon, IconButton, Seen, T, useLook, type IconName } from '@/components/ui';
import { useAddLine } from '@/features/add/add-line';
import type { Aim } from '@/features/add/sort';
import { Press } from '@/components/motion';
import { tick } from '@/lib/haptics';
import { space, type Accent } from '@/theme';
import { First } from './unfolded';

export interface Opened { id: string; title: string; icon: IconName; accent: Accent; node: ReactNode; /** What the line at the bottom adds. Without it there is none: it has a way to add of its own. */ aim?: Aim; /** To its own page, for who wants all of it. */ page?: () => void }

/** Opens one of these over Home. Not everywhere is there room for it. */
export const Over = createContext<((what: Opened) => void) | null>(null);

/** One space over Home: what is in it, open already, and a line to add to it at the bottom, under the thumb. */
export function Panel({ of, shown, onClose }: { of: Opened; /** Closed ones stay alive, to keep half a sentence. */ shown: boolean; onClose: () => void }) {
  const colors = useColors();
  const { mode } = useLook();
  const { title, icon, accent, node, aim, page } = of;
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
              {page ? <Press accessibilityRole="button" accessibilityLabel={`Open the ${title} page`} hitSlop={6} onPress={() => { tick(); page(); }} style={styles.page}><T kind="small" strong size={13.5} color={accent.strong}>Open page</T><Icon name="chevron-right" size={16} color={accent.strong} /></Press> : null}
              <IconButton name="x" label={`Fold up ${title}`} color={colors.muted} onPress={() => { tick(); onClose(); }} />
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.l, paddingBottom: space.l }}>
              <Seen value={shown}><AddsBelow value><First value>{node}</First></AddsBelow></Seen>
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
  page: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 40 },
  add: { paddingHorizontal: space.m, paddingTop: space.m },
});
