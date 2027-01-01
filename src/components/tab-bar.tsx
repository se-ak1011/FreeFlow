import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, SlideInLeft, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tick } from '@/lib/haptics';
import { worst } from '@/features/news/news';
import type { Dot } from '@/features/news/api';
import { WeekCard } from '@/features/calendar/week-card';
import { useTogether } from '@/features/home/dock';
import { useSummaries } from '@/features/spaces/summaries';
import { useSpot } from '@/features/tour/spots';
import { radius, space, type Area } from '@/theme';
import { Marker } from './badge';
import { themed, useColors } from './look';
import { Lock, premiumSpaces } from './premium';
import { Press } from './motion';
import { aroundHome, groupTabs, type Tab, type TabGroup } from './tabs';
import { AccentProvider, Bare, Icon, T, useLook, type IconName } from './ui';

export const barHeight = 66;
export const railWidth = 58;
/** On the right or at the bottom, for the quick note button. */
const noteSpace = 68;

/** The tabs, in the place this person chose for them. */
export function TabBar(props: BottomTabBarProps & { list: Tab[]; dots: Partial<Record<Area, Dot>> }) {
  const alone = useTogether();
  return alone && props.state.routes[props.state.index].name === 'home' ? null : <Bar {...props} />;
}

function Bar({ list, state, emitter, navigateToTab, insets, dots }: BottomTabBarProps & { list: Tab[]; dots: Partial<Record<Area, Dot>> }) {
  const spot = useSpot('bar');
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const { accents, tabs: place, tabNames, corner } = useLook();
  const current = state.routes[state.index].name as Area;
  // Whatever takes you to another space closes it.
  const [opened, setOpened] = useState<{ what: TabGroup | 'menu'; at: Area } | null>(null);
  const open = opened?.at === current ? opened.what : null;
  const setOpen = (what: TabGroup | 'menu' | null) => setOpened(what && { what, at: current });
  /** One dot for several tabs. Home repeats what the others say. */
  const together = (areas: Area[]): Dot | undefined => {
    const all = areas.filter((a) => a !== 'home' || areas.length === 1).map((a) => dots[a]).filter((d) => d !== undefined);
    return all.length ? { count: all.reduce((n, d) => n + d.count, 0), level: worst(all.map((d) => d.level)) } : undefined;
  };
  const go = (area: Area) => {
    tick();
    setOpen(null);
    const route = state.routes.find((r) => r.name === area)!;
    // Pressing the tab you are on takes you back to its first page: its stack listens for this event.
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (area !== current && !event.defaultPrevented) navigateToTab(route.key);
  };

  if (place === 'menu') {
    const others: { title: string; icon: IconName; href: '/notes' | '/locked' | '/wallet' | '/look' | '/account' }[] = [
      { title: 'All quick notes', icon: 'edit-3', href: '/notes' }, { title: 'Locked notes', icon: 'lock', href: '/locked' }, { title: 'Wallet', icon: 'credit-card', href: '/wallet' }, { title: 'Make it yours', icon: 'droplet', href: '/look' }, { title: 'Settings', icon: 'settings', href: '/account' },
    ];
    return (
      <>
        <Press ref={spot} accessibilityRole="button" accessibilityLabel="Open the menu" onPress={() => { tick(); setOpen('menu'); }}
          style={[styles.menuButton, { bottom: insets.bottom + space.l, left: insets.left + space.l, }, accents[current].solid]}>
          <Icon name="menu" size={26} color={accents.home.on} />
          <Marker dot={together(list.map((t) => t.area))} style={{ top: -3, right: -3 }} />
        </Press>
        {open === 'menu' ? (
          <Over onClose={() => setOpen(null)}>
            <Animated.View entering={SlideInLeft.duration(220)} style={[styles.drawer, { paddingTop: insets.top + space.l, paddingBottom: insets.bottom + space.l, paddingLeft: insets.left + space.m }]}>
              <ScrollView contentContainerStyle={{ gap: 4 }}>
                {list.map((t) => <Line key={t.area} icon={t.icon} title={t.title} area={t.area} dot={dots[t.area]} on={t.area === current} onPress={() => go(t.area)} />)}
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
      <View ref={spot} style={[styles.rail, { paddingTop: insets.top + space.s, paddingBottom: insets.bottom + (place === 'right' ? noteSpace : space.s) }]}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {list.map((t) => <Item key={t.area} {...t} dot={dots[t.area]} areas={[t.area]} current={current} width={railWidth} height={each} named={tabNames && each >= 52} onPress={() => go(t.area)} />)}
        </ScrollView>
      </View>
    );
  }

  const panel = open && open !== 'menu' ? (
    <Over onClose={() => setOpen(null)}>
      <Animated.View entering={FadeInDown.duration(180)} style={[styles.group, { borderRadius: corner, bottom: barHeight + insets.bottom + (place === 'home' ? space.xl + 4 : space.s), left: insets.left + space.m, right: insets.right + space.m, maxHeight: height - insets.top - insets.bottom - barHeight - space.xl * 2 }]}>
        {place === 'home' ? <Spaces group={open} dots={dots} current={current} onOpen={go} onPage={(href) => { tick(); setOpen(null); router.push(href); }} />
          : open.tabs.map((t) => <Line key={t.area} icon={t.icon} title={t.title} area={t.area} dot={dots[t.area]} on={t.area === current} onPress={() => go(t.area)} />)}
      </Animated.View>
    </Over>
  ) : null;

  if (place === 'home') {
    const { before, home, after } = aroundHome(list);
    const each = width / 5;
    const item = (g: TabGroup) => (
      <Item key={g.title} title={g.title} icon={g.icon} dot={together(g.tabs.map((t) => t.area))} areas={g.tabs.map((t) => t.area)} current={current} width={each} height={barHeight - 6} named={tabNames}
        onPress={() => { if (g.tabs.length === 1) go(g.tabs[0].area); else { tick(); setOpen(g); } }} />
    );
    return (
      <View ref={spot} style={[styles.bar, { height: barHeight + insets.bottom }]}>
        {before.map(item)}
        <View style={{ width: each, alignItems: 'center' }}>
          <Press accessibilityRole="tab" accessibilityLabel={said(home.title, dots.home)} accessibilityState={{ selected: current === 'home' }} aria-selected={current === 'home'} onPress={() => go('home')} style={[styles.middle, accents.home.solid]}>
            <Icon name="home" size={27} color={accents.home.on} />
            <Marker dot={dots.home} style={{ top: -3, right: -3 }} />
          </Press>
        </View>
        {/* The last fifth is for the quick note button. */}
        {after.map(item)}
        {panel}
      </View>
    );
  }

  const items: TabGroup[] = place === 'grouped' ? groupTabs(list) : list.map((t) => ({ ...t, tabs: [t] }));
  const each = (width - noteSpace - insets.left - insets.right) / items.length;
  return (
    <View ref={spot} style={[styles.bar, { height: barHeight + insets.bottom, paddingLeft: insets.left, paddingRight: noteSpace + insets.right }]}>
      {items.map((g) => (
        <Item key={g.title} title={g.title} icon={g.icon} dot={together(g.tabs.map((t) => t.area))} areas={g.tabs.map((t) => t.area)} current={current} width={each} height={barHeight - 6}
          // With every tab on a small phone there is only room for the icons.
          named={tabNames && each >= 40} onPress={() => { if (g.tabs.length === 1) go(g.tabs[0].area); else { tick(); setOpen(g); } }} />
      ))}
      {panel}
    </View>
  );
}

/** The spaces behind a button, each with what is going on there. */
function Spaces({ group, dots, current, onOpen, onPage }: { group: TabGroup; dots: Partial<Record<Area, Dot>>; current: Area; onOpen: (area: Area) => void; onPage: (href: '/locked' | '/wallet') => void }) {
  const summaries = useSummaries();
  const [unfolded, setUnfolded] = useState(false);
  const { calendar } = useLook().accents;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 4 }}>
      <T kind="heading" size={22} style={{ paddingHorizontal: space.m, paddingTop: space.s }}>{group.title}</T>
      {group.tabs.map((t) => {
        const { detail, mini } = summaries[t.area as keyof typeof summaries];
        if (t.area === 'calendar') {
          return (
            <View key={t.area}>
              <Line icon={t.icon} title={t.title} area={t.area} detail={detail} end={mini} dot={dots[t.area]} unfolded={unfolded} onPress={() => { tick(); setUnfolded(!unfolded); }} />
              {unfolded ? <View style={{ padding: space.m, paddingTop: space.s }}><AccentProvider value={calendar}><Bare value><WeekCard menu onPage={() => onOpen('calendar')} /></Bare></AccentProvider></View> : null}
            </View>
          );
        }
        return <Line key={t.area} icon={t.icon} title={t.title} area={t.area} detail={detail} end={mini} dot={dots[t.area]} on={t.area === current} onPress={() => onOpen(t.area)} />;
      })}
      {group.title === 'Family' || group.title === 'Daily life' ? (
        <>
          <Line icon="lock" title="Locked notes" area="money" detail="Passwords and codes" onPress={() => onPage('/locked')} />
          <Line icon="credit-card" title="Wallet" area="money" detail="Loyalty cards, health numbers, passports" onPress={() => onPage('/wallet')} />
        </>
      ) : null}
    </ScrollView>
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

const said = (title: string, dot?: Dot) => (dot ? `${title}, ${dot.count} ${dot.level === 'red' ? 'urgent' : 'for you'}` : title);

function Item({ title, icon, areas, current, width, height, named, dot, onPress }: {
  dot?: Dot;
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
    <Pressable accessibilityRole={group ? 'button' : 'tab'} accessibilityLabel={group ? `${said(title, dot)}: open` : said(title, dot)} accessibilityState={{ selected: focused }} aria-selected={group ? undefined : focused}
      onPress={onPress} style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[styles.icon, { width: Math.min(48, width) }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: accent.soft, borderRadius: 16 }, pill]} />
        <Icon name={icon} size={21} color={focused ? accent.strong : colors.muted} />
        <Marker dot={dot} style={{ top: -4, right: Math.max(0, (Math.min(48, width) - 40) / 2) }} />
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

function Line({ icon, title, area, on, dot, detail, end, unfolded, onPress }: { /** For one that unfolds where it is. */ unfolded?: boolean; dot?: Dot; detail?: string; end?: ReactNode; icon: IconName; title: string; area: Area; on?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const accent = useLook().accents[area];
  return (
    <Press accessibilityRole={on === undefined ? 'button' : 'tab'} accessibilityLabel={said(title, dot)} accessibilityState={{ selected: on }} aria-selected={on} aria-expanded={unfolded} onPress={onPress} style={[styles.line, on && { backgroundColor: accent.soft }]}>
      <Icon name={icon} size={20} color={accent.strong} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T kind="label" color={on ? accent.strong : undefined}>{title}</T>{premiumSpaces.includes(area) ? <Lock /> : null}</View>
        {detail ? <T kind="small" size={13} numberOfLines={1}>{detail}</T> : null}
      </View>
      <Marker dot={dot} style={{ position: 'relative' }} />
      {end}
      {unfolded === undefined ? null : <Icon name={unfolded ? 'chevron-up' : 'chevron-down'} size={18} color={accent.strong} />}
    </Press>
  );
}

const useStyles = themed((colors) => ({
  bar: { flexDirection: 'row', paddingTop: 6, backgroundColor: colors.surface },
  rail: { width: railWidth, backgroundColor: colors.surface },
  middle: { width: 62, height: 62, marginTop: -24, borderRadius: 31, borderWidth: 4, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  icon: { height: 32, alignItems: 'center', justifyContent: 'center' },
  shade: { backgroundColor: colors.shade },
  group: { position: 'absolute', maxWidth: 420, padding: space.s, gap: 4, backgroundColor: colors.surface },
  drawer: { width: 280, maxWidth: '85%', height: '100%', paddingRight: space.m, backgroundColor: colors.surface, borderTopRightRadius: 24, borderBottomRightRadius: 24 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 50, paddingHorizontal: space.m, borderRadius: radius.s },
  rule: { height: 1, backgroundColor: colors.line, marginVertical: space.s },
  menuButton: {
    position: 'absolute', width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
  },
}));
