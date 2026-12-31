import { createContext, useCallback, useEffect, useState, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { AddsBelow } from '@/components/board';
import { useColors } from '@/components/look';
import { Cell, LongCell, useSize } from '@/components/organic';
import { AccentProvider, Icon, IconButton, Seen, T, useLook, type IconName } from '@/components/ui';
import { useAddLine } from '@/features/add/add-line';
import type { Aim } from '@/features/add/sort';
import { tick } from '@/lib/haptics';
import { pointOf } from './orbit';
import { space, type Accent } from '@/theme';

export interface Opened { id: string; title: string; icon: IconName; /** Instead of the icon. */ sign?: (color: string) => ReactNode; accent: Accent; node: ReactNode; /** What the line at the bottom adds. Without it there is none: it has a way to add of its own. */ aim?: Aim }

type Accents = ReturnType<typeof useLook>['accents'];
/** Opens one of these over Home. */
export const Over = createContext<(what: Opened) => void>(() => {});

/** Home, whichever way it looks, with what opens over it. */
export function WithPanels({ children }: { children: ReactNode }) {
  const { accents } = useLook();
  const [over, setOver] = useState<{ all: (Opened & { from: Accents })[]; id: string | null }>({ all: [], id: null });
  const show = useCallback((next: Opened) => setOver(({ all }) => ({ all: [...all.filter((o) => o.id !== next.id), { ...next, from: accents }], id: next.id })), [accents]);
  const shut = useCallback(() => setOver(({ all }) => ({ all, id: null })), []);
  return <Over value={show}><View style={{ flex: 1 }}>{children}{over.all.map((o) => <Panel key={o.id} of={o} shown={o.id === over.id} onClose={shut} />)}</View></Over>;
}

/** One space over Home, in a cell of the honeycomb as large as the page: what is in it, open already, and a line to add to it at the bottom, under the thumb. */
function Panel({ of, shown, onClose }: { of: Opened & { from: Accents }; /** Closed ones stay alive, to keep half a sentence. */ shown: boolean; onClose: () => void }) {
  const colors = useColors();
  const { mode, tabs, accents } = useLook();
  const top = useSafeAreaInsets().top;
  const [size, measure] = useSize();
  const { title, icon, sign, node, aim } = of;
  // The colours can change while it is open, with Migraine mode in there.
  const accent = of.from === accents ? of.accent : accents[of.accent.area];
  const point = pointOf(size.width, size.height);
  // Above the keyboard every line counts, so there the cell ends flat.
  const short = size.height > 0 && size.height < 400;
  useEffect(() => { if (!shown) return; const back = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; }); return () => back.remove(); }, [shown, onClose]);
  return (
    <View style={[StyleSheet.absoluteFill, !shown && { display: 'none' }]} testID={shown ? 'panel' : undefined}>
      <Animated.View entering={FadeIn.duration(160)} style={[StyleSheet.absoluteFill, { backgroundColor: mode === 'dark' ? 'rgba(0, 0, 0, 0.72)' : 'rgba(27, 18, 48, 0.45)' }]}>
        <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none" style={[styles.frame, { paddingTop: top + 44, paddingBottom: short ? 4 : tabs === 'home' ? 28 : 8 }]}>
        <Animated.View entering={SlideInDown.duration(220)} onLayout={measure} style={styles.panel}>
          <LongCell size={size} top={point} bottom={short ? 0 : point} fill={accent.sheet} line={accent.frame} />
          <AccentProvider value={accent}>
            <View style={[styles.head, { height: point }]}>
              <View style={styles.sign}><Cell width={66} fill={accent.cell.fill} line={accent.frame} shadow={accent.cell.shadow}>{sign?.(accent.cell.mark) ?? <Icon name={icon} size={28} color={accent.cell.mark} />}</Cell></View>
              <T kind="heading" size={24} accessibilityRole="header" numberOfLines={1} style={{ maxWidth: '68%', paddingHorizontal: 10, textAlign: 'center' }}>{title}</T>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.l, paddingTop: space.s, paddingBottom: space.l }}>
              <Seen value={shown}><AddsBelow value>{node}</AddsBelow></Seen>
            </ScrollView>
            {aim ? <Adding key={of.id} aim={aim} /> : null}
            {/* In the point at the bottom, right under the thumb. */}
            {short ? null : <View style={{ height: point, alignItems: 'center' }}><IconButton name="x" label={`Fold up ${title}`} color={colors.muted} onPress={() => { tick(); onClose(); }} /></View>}
          </AccentProvider>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Adding({ aim }: { aim: Aim }) {
  const { line, sheet } = useAddLine(aim, { quiet: true });
  return <View style={styles.add}>{line}{sheet}</View>;
}

const styles = StyleSheet.create({
  frame: { flex: 1, paddingHorizontal: 5 },
  panel: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  head: { alignItems: 'center', justifyContent: 'flex-end' },
  /** On the point, half out of it. */
  sign: { position: 'absolute', top: -38 },
  add: { paddingHorizontal: space.m, paddingTop: space.s, paddingBottom: 6 },
});
