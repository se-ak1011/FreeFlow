import Feather from '@expo/vector-icons/Feather';
import { router, useIsFocused, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { createContext, use, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '@/lib/errors';
import { success, tick } from '@/lib/haptics';
import { accents, colors, fonts, planColors, radius, space, tones, type Accent, type Tone } from '@/theme';
import { Burst, Press, Waves } from './motion';

export type IconName = ComponentProps<typeof Feather>['name'];

const AccentContext = createContext<Accent>(accents.home);
export const AccentProvider = AccentContext;
export const useAccent = () => use(AccentContext);

const textStyles = StyleSheet.create({
  title: { fontFamily: fonts.heading, fontSize: 31, lineHeight: 38, color: colors.ink },
  heading: { fontFamily: fonts.heading, fontSize: 21, lineHeight: 28, color: colors.ink },
  label: { fontFamily: fonts.strong, fontSize: 15, lineHeight: 21, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
});

export function T({ kind = 'body', color, style, children, ...rest }: ComponentProps<typeof Text> & {
  kind?: keyof typeof textStyles;
  color?: string;
}) {
  const heading = kind === 'title' || kind === 'heading';
  return (
    <Text accessibilityRole={heading ? 'header' : undefined} {...rest} style={[textStyles[kind], color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

export const Icon = ({ name, size = 20, color = colors.ink }: { name: IconName; size?: number; color?: string }) => (
  <Feather name={name} size={size} color={color} />
);

/** Who can see what is on this screen. Shown under every title. */
function Audience({ of, locked, color }: { of: 'both' | 'me' | string; locked: boolean; color: string }) {
  const text = of === 'both' ? 'Shared by you both' : of === 'me' ? 'Only you can see this' : of;
  return (
    <View style={styles.audience}>
      <Icon name={locked ? 'lock' : 'users'} size={14} color={color} />
      <T kind="small" color={color} style={{ flexShrink: 1 }}>{text}</T>
    </View>
  );
}

interface LoadState { isPending: boolean; error: unknown; refetch: () => unknown; isRefetching: boolean; data: unknown }

/** White clock and battery, for as long as this screen's coloured header is behind them. */
const LightStatusBar = () => (useIsFocused() ? <StatusBar style="light" /> : null);

/** Page scaffold: scrolling, keyboard, pull to refresh, loading and error states. */
export function Screen({ title, audience, locked = audience === 'me', root, action, loads = [], children }: {
  title?: string;
  audience?: string;
  /** Shows a lock instead of people next to the audience. */
  locked?: boolean;
  /** First screen of an area: gets a coloured header of its own and keeps clear of the status bar. */
  root?: boolean;
  action?: ReactNode;
  loads?: LoadState[];
  children: ReactNode;
}) {
  const accent = useAccent();
  const insets = useSafeAreaInsets();
  const failed = loads.find((q) => q.error && q.data === undefined);
  const pending = loads.some((q) => q.isPending);
  const hero = Boolean(root && title);
  const heading = title ? (
    <View style={styles.titleRow}>
      <View style={styles.fill}>
        <T kind="title" color={hero ? '#FFFFFF' : undefined}>{title}</T>
        {audience ? <Audience of={audience} locked={locked} color={hero ? '#FFFFFF' : accent.strong} /> : null}
      </View>
      {action}
    </View>
  ) : null;
  const reload = () => loads.forEach((q) => void q.refetch());
  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={root ? 0 : 90}>
      {hero ? <><LightStatusBar /><View style={{ height: insets.top, backgroundColor: accent.strong }} /></> : null}
      <ScrollView
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        refreshControl={loads.length ? <RefreshControl refreshing={false} onRefresh={reload} tintColor={hero ? '#FFFFFF' : accent.strong} colors={[accent.strong]} /> : undefined}
      >
        {hero ? (
          <View>
            <View style={[styles.hero, { backgroundColor: accent.strong }]}><View style={styles.heroInner}>{heading}</View></View>
            <Waves accent={accent} />
          </View>
        ) : null}
        <View style={[styles.page, root && !hero && { paddingTop: insets.top + space.l }]}>
          {hero ? null : heading}
          {failed ? (
            <Card>
              <T>{errorMessage(failed.error)}</T>
              <Button label="Try again" kind="soft" onPress={reload} />
            </Card>
          ) : pending ? (
            <ActivityIndicator color={accent.strong} style={{ marginTop: space.xxl }} accessibilityLabel="Loading" />
          ) : children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; tint?: boolean }) {
  const accent = useAccent();
  return <View style={[styles.card, tint && { backgroundColor: accent.soft }, style]}>{children}</View>;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space.m }}>
      <View style={styles.sectionHead}>
        <T kind="heading" style={styles.fill}>{title}</T>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Button({ label, onPress, kind = 'solid', icon, busy, disabled }: {
  label: string;
  onPress: () => void;
  kind?: 'solid' | 'soft' | 'plain' | 'danger';
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
}) {
  const accent = useAccent();
  const color = { solid: '#FFFFFF', soft: accent.strong, plain: accent.strong, danger: colors.danger }[kind];
  const backgroundColor = { solid: accent.strong, soft: accent.soft, plain: 'transparent', danger: 'transparent' }[kind];
  const off = busy || disabled;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={[styles.button, { backgroundColor, opacity: disabled ? 0.45 : 1 }]}
    >
      {busy ? <ActivityIndicator color={color} size="small" /> : icon ? <Icon name={icon} size={18} color={color} /> : null}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Press>
  );
}

export function IconButton({ name, label, onPress, color }: { name: IconName; label: string; onPress: () => void; color?: string }) {
  const accent = useAccent();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }]}>
      <Icon name={name} color={color ?? accent.strong} />
    </Pressable>
  );
}

/** A tappable line in a list. Put several inside a <List>. */
export function Row({ title, lines, detail, icon, tone, onPress, href, right, done, below }: {
  title: string;
  /** Cut the title off after this many lines. */
  lines?: number;
  detail?: string;
  icon?: IconName;
  /** Icon colour. The area's own by default. */
  tone?: Tone;
  onPress?: () => void;
  href?: Href;
  right?: ReactNode;
  done?: boolean;
  /** Extra content under the text. */
  below?: ReactNode;
}) {
  const accent = useAccent();
  const tint = tone ? tones[tone] : accent;
  const press = onPress ?? (href ? () => router.push(href) : undefined);
  const content = (
    <>
      {icon ? <View style={[styles.rowIcon, { backgroundColor: tint.soft }]}><Icon name={icon} size={19} color={tint.strong} /></View> : null}
      <View style={styles.fill}>
        <T kind="label" numberOfLines={lines} style={done ? styles.done : null}>{title}</T>
        {detail ? <T kind="small" numberOfLines={2}>{detail}</T> : null}
        {below}
      </View>
      {right ?? (press ? <Icon name="chevron-right" size={18} color={colors.muted} /> : null)}
    </>
  );
  if (!press) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={press} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      {content}
    </Pressable>
  );
}

export function List({ children }: { children: ReactNode }) {
  return <View style={[styles.card, styles.list]}>{children}</View>;
}

/** Ticks at once, while `onPress` is still saving. Falls back to `checked` if saving fails. */
export function Checkbox({ checked, label, onPress }: { checked: boolean; label: string; onPress: () => unknown }) {
  const accent = useAccent();
  const [next, setNext] = useState<boolean | null>(null);
  const [ticks, setTicks] = useState(0);
  const on = next ?? checked;
  const scale = useSharedValue(1);
  const bounce = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const press = async () => {
    if (next !== null) return;
    setNext(!checked);
    if (checked) tick();
    else {
      success();
      setTicks((n) => n + 1);
      scale.set(0.6);
      scale.set(withSpring(1, { duration: 500, dampingRatio: 0.4 }));
    }
    await onPress();
    setNext(null);
  };
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => void press()} style={styles.checkHit}>
      <Burst count={ticks} colors={burstColors} />
      <Animated.View style={[styles.check, { borderColor: accent.strong }, on && { backgroundColor: accent.strong }, bounce]}>
        {on ? <Icon name="check" size={16} color="#FFFFFF" /> : null}
      </Animated.View>
    </Pressable>
  );
}
const burstColors = Object.values(planColors).map((c) => c.fill);

/** Big coloured button to a part of the app, with a line about what is going on there. Put them inside <Tiles>. */
export function Tile({ title, detail, icon, tone, href, onPress }: {
  title: string; detail?: string; icon: IconName; tone: Tone; href?: Href; onPress?: () => void;
}) {
  const { strong, soft } = tones[tone];
  return (
    <Press accessibilityRole="button" accessibilityLabel={detail ? `${title}, ${detail}` : title} style={[styles.tile, { backgroundColor: soft }]}
      onPress={onPress ?? (() => router.push(href!))}>
      <View style={[styles.tileIcon, { backgroundColor: strong }]}><Icon name={icon} size={20} color="#FFFFFF" /></View>
      <View>
        <T style={styles.tileTitle} color={strong}>{title}</T>
        {detail ? <T kind="small" color={colors.ink} numberOfLines={2}>{detail}</T> : null}
      </View>
    </Press>
  );
}
export const Tiles = ({ children }: { children: ReactNode }) => <View style={styles.tiles}>{children}</View>;

export function Progress({ done, total, tone }: { done: number; total: number; tone: Tone }) {
  const { strong, soft } = tones[tone];
  const width = useSharedValue(0);
  const share = total ? done / total : 0;
  useEffect(() => { width.set(withDelay(150, withTiming(share, { duration: 700 }))); }, [share, width]);
  const style = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View style={[styles.track, { backgroundColor: soft }]} accessible accessibilityRole="progressbar" accessibilityLabel={`${done} of ${total} done`}>
      <Animated.View style={[styles.bar, { backgroundColor: strong }, style]} />
    </View>
  );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <T color={colors.muted}>{text}</T>
      {action}
    </View>
  );
}

export function Bullets({ items, style }: { items: string[]; style?: StyleProp<TextStyle> }) {
  const accent = useAccent();
  return (
    <View style={{ gap: space.s }}>
      {items.map((item, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.m }}>
          <View style={[styles.dot, { backgroundColor: accent.strong }]} />
          <T style={[styles.fill, style]}>{item}</T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { paddingTop: space.l, paddingBottom: space.s, marginTop: -600, borderTopWidth: 0 },
  heroInner: { marginTop: 600, width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: space.l },
  page: { padding: space.l, paddingTop: space.s, paddingBottom: 112, gap: space.xl, width: '100%', maxWidth: 680, alignSelf: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.m },
  audience: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  card: { backgroundColor: colors.surface, borderRadius: radius.m, padding: space.l, gap: space.m },
  list: { paddingVertical: space.xs, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 56, paddingVertical: space.s },
  rowIcon: { width: 40, height: 40, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center' },
  done: { textDecorationLine: 'line-through', color: colors.muted },
  button: { minHeight: 48, borderRadius: radius.pill, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  buttonText: { fontFamily: fonts.strong, fontSize: 16 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  checkHit: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  check: { width: 27, height: 27, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  tile: { flexGrow: 1, flexBasis: '45%', minHeight: 132, borderRadius: radius.m, padding: space.l, gap: space.m, justifyContent: 'space-between' },
  tileIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', marginTop: space.s },
  bar: { height: 10, borderRadius: 5 },
  empty: { gap: space.m, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
});
