import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, SlideInLeft, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tick } from '@/lib/haptics';
import { radius, space, type Area } from '@/theme';
import { themed, useColors } from './look';
import { Press } from './motion';
import { groupTabs, type Tab, type TabGroup } from './tabs';
import { Icon, T, useLook, type IconName } from './ui';

export const barHeight = 66;
export const railWidth = 58;
/** On the right or at the bottom, for the quick note button. */
const noteSpace = 68;

/** The tabs, in the place this person chose for them. */
export function TabBar({ list, state, emitter, navigateToTab, insets }: BottomTabBarProps & { list: Tab[] }) {
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const { accents, tabs: place, tabNames, corner } = useLook();
  const [open, setOpen] = useState<TabGroup | 'menu' | null>(null);
  const current = state.routes[state.index].name as Area;
  const go = (area: Area) => {
    tick();
    setOpen(null);
    const route = state.routes.find((r) => r.name === area)!;
    // Pressing the tab you are on takes you back to its first page: its stack listens for this event.
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (area !== current && !event.defaultPrevented) navigateToTab(route.key);
  };

  if (place === 'menu') {
    const others: { title: string; icon: IconName; href: '/notes' | '/look' | '/account' }[] = [
      { title: 'All quick notes', icon: 'edit-3', href: '/notes' }, { title: 'Make it yours', icon: 'droplet', href: '/look' }, { title: 'Settings and partner', icon: 'settings', href: '/account' },
    ];
    return (
      <>
        <Press accessibilityRole="button" accessibilityLabel="Open the menu" onPress={() => { tick(); setOpen('menu'); }}
          style={[styles.menuButton, { bottom: insets.bottom + space.l, left: insets.left + space.l, }, accents[current].solid]}>
          <Icon name="menu" size={26} color="#FFFFFF" />
        </Press>
        {open === 'menu' ? (
          <Over onClose={() => setOpen(null)}>
            <Animated.View entering={SlideInLeft.duration(220)} style={[styles.drawer, { paddingTop: insets.top + space.l, paddingBottom: insets.bottom + space.l, paddingLeft: insets.left + space.m }]}>
              <ScrollView contentContainerStyle={{ gap: 4 }}>
                {list.map((t) => <Line key={t.area} icon={t.icon} title={t.title} area={t.area} on={t.area === current} onPress={() => go(t.area)} />)}
                <View style={styles.rule} />
                {others.map((o) => <Line key={o.href} icon={o.icon} title={o.title} area="home" onPress={() => { tick(); setOpen(null); router.push(o.href); }} />)}
              </ScrollView>
            </Animated.View>
          </Over>
        ) : null}
      </>
    );
  }

  if (place === 'left' || place === 'right') {
    const room = height - insets.top - insets.bottom - noteSpace - space.m;
    const each = Math.min(64, Math.max(44, room / list.length));
    return (
      <View style={[styles.rail, { paddingTop: insets.top + space.s, paddingBottom: insets.bottom + (place === 'right' ? noteSpace : space.s) }]}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {list.map((t) => <Item key={t.area} {...t} areas={[t.area]} current={current} width={railWidth} height={each} named={tabNames && each >= 52} onPress={() => go(t.area)} />)}
        </ScrollView>
      </View>
    );
  }

  const items: TabGroup[] = place === 'grouped' ? groupTabs(list) : list.map((t) => ({ ...t, tabs: [t] }));
  const each = (width - noteSpace - insets.left - insets.right) / items.length;
  return (
    <View style={[styles.bar, { height: barHeight + insets.bottom, paddingLeft: insets.left, paddingRight: noteSpace + insets.right }]}>
      {items.map((g) => (
        <Item key={g.title} title={g.title} icon={g.icon} areas={g.tabs.map((t) => t.area)} current={current} width={each} height={barHeight - 6}
          // With every tab on a small phone there is only room for the icons.
          named={tabNames && each >= 40} onPress={() => { if (g.tabs.length === 1) go(g.tabs[0].area); else { tick(); setOpen(g); } }} />
      ))}
      {open && open !== 'menu' ? (
        <Over onClose={() => setOpen(null)}>
          <Animated.View entering={FadeInDown.duration(180)} style={[styles.group, { borderRadius: corner, bottom: barHeight + insets.bottom + space.s, left: insets.left + space.m, right: insets.right + space.m }]}>
            {open.tabs.map((t) => <Line key={t.area} icon={t.icon} title={t.title} area={t.area} on={t.area === current} onPress={() => go(t.area)} />)}
          </Animated.View>
        </Over>
      ) : null}
    </View>
  );
}

/** Something that lies over the page until you tap next to it. */
function Over({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const styles = useStyles();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, styles.shade]} onPress={onClose} accessibilityLabel="Close" />
      {children}
    </Modal>
  );
}

function Item({ title, icon, areas, current, width, height, named, onPress }: {
  title: string; icon: IconName; areas: Area[]; current: Area; width: number; height: number; named: boolean; onPress: () => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const { accents, lettering, textSize } = useLook();
  const focused = areas.includes(current);
  const accent = accents[focused ? current : areas[0]];
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => { on.set(withSpring(focused ? 1 : 0, { duration: 450, dampingRatio: 0.6 })); }, [focused, on]);
  const pill = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scaleX: 0.5 + 0.5 * on.value }] }));
  const group = areas.length > 1;
  return (
    <Pressable accessibilityRole={group ? 'button' : 'tab'} accessibilityLabel={group ? `${title}: open` : title} accessibilityState={{ selected: focused }} aria-selected={group ? undefined : focused}
      onPress={onPress} style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[styles.icon, { width: Math.min(48, width) }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: accent.soft, borderRadius: 16 }, pill]} />
        <Icon name={icon} size={21} color={focused ? accent.strong : colors.muted} />
      </View>
      {named ? (
        // Wider than its tab if need be: the neighbours have room to spare.
        <Text allowFontScaling={false} numberOfLines={1} style={{
          width: width + 24, maxWidth: width + 24, marginTop: 2, textAlign: 'center', color: focused ? accent.strong : colors.muted,
          fontFamily: lettering.strong, fontSize: Math.min(11, width / 5) * (lettering.bodyScale / textSize),
        }}>{title}</Text>
      ) : null}
    </Pressable>
  );
}

function Line({ icon, title, area, on, onPress }: { icon: IconName; title: string; area: Area; on?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const accent = useLook().accents[area];
  return (
    <Press accessibilityRole={on === undefined ? 'button' : 'tab'} accessibilityLabel={title} accessibilityState={{ selected: on }} aria-selected={on} onPress={onPress} style={[styles.line, on && { backgroundColor: accent.soft }]}>
      <Icon name={icon} size={20} color={accent.strong} />
      <T kind="label" color={on ? accent.strong : undefined} style={{ flex: 1 }}>{title}</T>
    </Press>
  );
}

const useStyles = themed((colors) => ({
  bar: { flexDirection: 'row', paddingTop: 6, backgroundColor: colors.surface },
  rail: { width: railWidth, backgroundColor: colors.surface },
  icon: { height: 32, alignItems: 'center', justifyContent: 'center' },
  shade: { backgroundColor: colors.shade },
  group: { position: 'absolute', maxWidth: 420, padding: space.s, gap: 4, backgroundColor: colors.surface },
  drawer: { width: 280, maxWidth: '85%', height: '100%', paddingRight: space.m, backgroundColor: colors.surface, borderTopRightRadius: 24, borderBottomRightRadius: 24 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 50, paddingHorizontal: space.m, borderRadius: radius.s },
  rule: { height: 1, backgroundColor: colors.line, marginVertical: space.s },
  menuButton: {
    position: 'absolute', width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(35, 26, 58, 0.35)',
  },
}));
