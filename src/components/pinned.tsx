import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewProps } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { tick } from '@/lib/haptics';
import { space, type Shine } from '@/theme';
import { useColors, useLook } from './look';
import { Press } from './motion';
import { Icon, T, type IconName } from './ui';

type Box = ComponentRef<typeof View>;
/** What is unfolded, and how to fold it. */
interface Pin { id: string; title: string; icon: IconName; color: string; glaze: Shine; depth: number; fold: () => void; /** Go there when it unfolds. */ seek?: boolean }
interface Kept { pin: Pin; box: RefObject<Box | null>; top: number; height: number }
interface Pins { set: (pin: Pin, box: RefObject<Box | null>) => void; drop: (id: string) => void }

const PinsContext = createContext<Pins | null>(null);
/** How deep something is folded into something else. */
export const Depth = createContext(0);

const bar = 50;
let count = 0;

/** For something that is unfolded: its title stays at the top of the page while you are in it. Goes on the view around all of it. */
export function usePin(open: boolean, { title, icon, color, glaze, fold, seek }: Omit<Pin, 'id' | 'depth'>) {
  const pins = use(PinsContext);
  const depth = use(Depth);
  const [id] = useState(() => `pin${count++}`);
  const box = useRef<Box>(null);
  useEffect(() => { if (open) pins?.set({ id, title, icon, color, glaze, depth, fold, seek }, box); else pins?.drop(id); });
  useEffect(() => () => pins?.drop(id), [pins, id]);
  return box;
}

/** A page that scrolls, with the title of what is unfolded staying at the top. */
export function PinScroll({ children, style, ...props }: ScrollViewProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const kept = useRef(new Map<string, Kept>());
  const content = useRef<Box>(null);
  const y = useRef(0);
  const measured = useRef(0);
  const [shown, setShown] = useState<Pin[]>([]);

  const look = useCallback(() => {
    const inside = [...kept.current.values()].filter(({ top, height, pin }) => {
      const under = y.current + (pin.depth ? bar : 0);
      // Once its own title is out of sight, until the end of it comes by.
      return height > 0 && top + 34 < under && top + height > under + bar + 40;
    }).sort((a, b) => a.pin.depth - b.pin.depth || a.top - b.top).map((k) => k.pin);
    // The card, and the innermost thing that is open in it.
    const next = inside.length > 2 ? [inside[0], inside.at(-1)!] : inside;
    setShown((now) => (now.length === next.length && now.every((p, i) => p.id === next[i].id && p.title === next[i].title && p.color === next[i].color) ? now : next));
  }, []);
  const measure = useCallback(() => {
    measured.current = Date.now();
    for (const k of kept.current.values()) if (content.current) k.box.current?.measureLayout(content.current, (_x, top, _w, height) => { k.top = top; k.height = height; look(); }, () => {});
    if (!kept.current.size) look();
  }, [look]);

  const pins = useMemo<Pins>(() => ({
    set: (pin, box) => { const known = kept.current.get(pin.id); kept.current.set(pin.id, { top: 0, height: 0, ...known, pin, box }); if (!known) { measure(); if (pin.seek) setTimeout(() => { if (content.current) box.current?.measureLayout(content.current, (_x, top) => scroll.current?.scrollTo({ y: Math.max(0, top - 2 * bar), animated: true }), () => {}); }, 120); } },
    drop: (id) => { if (kept.current.delete(id)) look(); },
  }), [measure, look]);

  const fold = (id: string) => {
    const k = kept.current.get(id);
    if (!k) return;
    tick();
    k.pin.fold();
    // Back to where its title is.
    scroll.current?.scrollTo({ y: Math.max(0, k.top - (k.pin.depth ? bar : 0) - space.m), animated: false });
  };
  const moved = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    y.current = e.nativeEvent.contentOffset.y;
    if (kept.current.size && Date.now() - measured.current > 250) measure(); else look();
  };
  return (
    <View style={style}>
      <ScrollView {...props} ref={scroll} style={style} onScroll={moved} scrollEventThrottle={32} onContentSizeChange={measure}>
        <View ref={content} collapsable={false} style={styles.tall}><PinsContext value={pins}>{children}</PinsContext></View>
      </ScrollView>
      {shown.length ? <Bar pins={shown} onFold={fold} /> : null}
    </View>
  );
}

function Bar({ pins, onFold }: { pins: Pin[]; onFold: (id: string) => void }) {
  const colors = useColors();
  const { corner, page } = useLook();
  return (
    <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(120)} style={[styles.bar, { left: page, right: page, backgroundColor: colors.surface, borderColor: colors.line, borderBottomLeftRadius: corner, borderBottomRightRadius: corner }]}>
      {pins.map((p, i) => (
        <Press key={p.id} accessibilityRole="button" accessibilityLabel={`Fold up ${p.title}`} accessibilityState={{ expanded: true }} aria-expanded onPress={() => onFold(p.id)}
          style={[styles.line, i ? { borderTopWidth: 1, borderColor: colors.line, paddingLeft: space.xl } : p.glaze, i === pins.length - 1 && { borderBottomLeftRadius: corner, borderBottomRightRadius: corner }]}>
          <Icon name={p.icon} size={i ? 16 : 19} color={p.color} />
          <T kind={i ? 'label' : 'heading'} size={i ? 15 : 18} color={p.color} accessibilityRole="none" numberOfLines={1} style={{ flex: 1 }}>{p.title}</T>
          <T kind="small" size={13} color={p.color}>Fold up</T>
          <Icon name="chevron-up" size={19} color={p.color} />
        </Press>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tall: { flexGrow: 1 },
  bar: { position: 'absolute', top: 0, zIndex: 5, borderWidth: 1, borderTopWidth: 0, overflow: 'hidden', boxShadow: '0 8px 20px rgba(0, 0, 0, 0.35)' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: bar, paddingHorizontal: space.l, borderWidth: 0, boxShadow: 'none' },
});
