import Feather from '@expo/vector-icons/Feather';
import { router, useIsFocused, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { createContext, use, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl,
  Text, View, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '@/lib/errors';
import { success, tick } from '@/lib/haptics';
import { glow, lift, radius, space, type Tone } from '@/theme';
import { fitWords } from './fit';
import { AccentContext, useAccent, useLook, themed, useColors, useTint } from './look';
import { Cell, rounded } from './organic';
import { PinScroll } from './pinned';
import { Burst, Press, Waves } from './motion';

export type IconName = ComponentProps<typeof Feather>['name'];

export const AccentProvider = AccentContext;
export { useAccent, useLook };

const sizes = { title: 30, heading: 21, label: 15, body: 16, small: 14 };

/** Text in the person's own lettering. `size` is the size it would have in a plain font; each lettering scales it to look the same. */
export function T({ kind = 'body', size = sizes[kind], strong, color, style, children, ...rest }: ComponentProps<typeof Text> & {
  kind?: keyof typeof sizes;
  size?: number;
  strong?: boolean;
  color?: string;
}) {
  const colors = useColors();
  const { lettering } = useLook();
  const heading = kind === 'title' || kind === 'heading';
  const fontSize = Math.round(size * (heading ? lettering.headingScale : lettering.bodyScale) * 2) / 2;
  return (
    <Text accessibilityRole={heading ? 'header' : undefined} {...rest} style={[{
      fontFamily: heading ? lettering.heading : strong || kind === 'label' ? lettering.strong : lettering.body,
      fontSize, lineHeight: Math.ceil(fontSize * (heading ? lettering.headingLine : kind === 'label' && lettering.strong === lettering.heading ? Math.max(lettering.bodyLine, lettering.headingLine) : lettering.bodyLine)), color: color ?? (kind === 'small' ? colors.muted : colors.ink),
    }, style]}>
      {children}
    </Text>
  );
}

/** Room for the arrow after a title, with the gap before it. */
const endRoom = 20;

/** A title whose words stay whole however little room there is: it measures them first, then shrinks a little or takes more lines. */
export function FitTitle({ title, size: full, color, end }: { title: string; size: number; color?: string; end?: ReactNode }) {
  const styles = useStyles();
  const { lettering } = useLook();
  const words = title.split(' ');
  // Kept per lettering and size, because those change the widths.
  const look = `${lettering.heading} ${lettering.headingScale}`;
  const [room, setRoom] = useState(0);
  const [measured, setMeasured] = useState<Record<string, number>>({});
  const widths = words.map((w) => measured[`${look} ${w}`]);
  const ready = room > 0 && widths.every(Boolean);
  const fit = (width: number) => (ready ? fitWords(words, widths, full * lettering.headingScale * 0.28, width) : { lines: [title], scale: 1 });
  const wide = fit(room);
  const beside = fit(room - endRoom);
  // The arrow makes way when the title would get small or need another line because of it.
  const showEnd = Boolean(end) && beside.lines.length <= wide.lines.length && (beside.scale >= 0.9 || beside.scale >= wide.scale);
  const { lines, scale } = showEnd ? beside : wide;
  const size = Math.floor(full * scale * 10) / 10;
  // Some letterings are tall, which would leave a gap between the lines. Each line keeps its full height, so no letter is cut off.
  const overlap = Math.max(0, lettering.headingLine - 1.15) * size * lettering.headingScale;
  return (
    <View style={styles.fit} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      <View style={styles.measureClip} aria-hidden importantForAccessibility="no-hide-descendants">
        <View style={styles.measure}>
          {words.map((w, i) => (
            <T key={`${look}${i}`} kind="heading" size={full} accessibilityRole="none" numberOfLines={1} onLayout={(e) => {
              const { width } = e.nativeEvent.layout;
              setMeasured((m) => ({ ...m, [`${look} ${w}`]: Math.ceil(width) + 1 }));
            }}>{w}</T>
          ))}
        </View>
      </View>
      <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.fitText}>
        {lines.map((line, i) => <T key={i} kind="heading" size={size} color={color} accessibilityRole="none" style={i ? { marginTop: -overlap } : null}>{line}</T>)}
      </View>
      {showEnd ? end : null}
    </View>
  );
}

export const Icon = ({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) => {
  const colors = useColors();
  return <Feather name={name} size={size} color={color ?? colors.ink} />;
};

/** How something that can't wait lights up inside a card or list: lighter than the light around the card itself. */
export const useLit = (): ViewStyle => { const { inner, tint } = glow[useLook().mode]; return { backgroundColor: tint, borderColor: inner, borderWidth: 1, borderRadius: 22, marginHorizontal: -7, paddingHorizontal: 6, marginVertical: 2 }; };

/** Who can see what is on this screen. Shown under every title. */
function Audience({ of, locked, color }: { of: 'me' | string; locked: boolean; color: string }) {
  const styles = useStyles();
  const text = of === 'me' ? 'Only you can see this' : of;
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

/** Where a whole page unfolds on Home, it is only what is on it: no title, and it scrolls with Home. */
export const Inline = createContext(false);
/** Whether what someone unfolded can still be seen. What is folded up again stays alive, to keep half a sentence. */
export const Seen = createContext(true);

/** Page scaffold: scrolling, keyboard, pull to refresh, loading and error states. */
/** On a page that is meant to fit the screen: how much of it there is for its content. */
export const Room = createContext(0);

export function Screen({ title, note, premium, audience, locked = audience === 'me', root, fill, action, loads = [], children }: {
  title?: string;
  /** A line under the title, in the colour that can be read there. */
  note?: (color: string) => ReactNode;
  /** A tiny lock behind the title: this will belong to the paid plan. */
  premium?: boolean;
  audience?: string;
  /** Shows a lock instead of people next to the audience. */
  locked?: boolean;
  /** First screen of an area: gets a coloured header of its own and keeps clear of the status bar. */
  root?: boolean;
  /** Makes the page at least as tall as the screen, so that its content can share the room. */
  fill?: boolean | 'snug';
  action?: ReactNode;
  loads?: LoadState[];
  children: ReactNode;
}) {
  const styles = useStyles();
  const accent = useAccent();
  const insets = useSafeAreaInsets();
  const failed = loads.find((q) => q.error && q.data === undefined);
  const pending = loads.some((q) => q.isPending);
  const { header, gap, page, tabs } = useLook();
  const onBar = tabs === 'home' || tabs === 'all' || tabs === 'grouped';
  const snug = fill === 'snug';
  // The button of Home stands out above the bar.
  const under = snug ? (tabs === 'home' ? 16 : onBar ? space.s : 66) : 66;
  const hero = Boolean(root && title) && header !== 'light';
  const [seen, setSeen] = useState(0);
  const [head, setHead] = useState(0);
  const sign = use(Sign);
  const heading = title ? (
    <View style={styles.titleRow} onLayout={hero ? undefined : (e) => setHead(e.nativeEvent.layout.height)}>
      {root && sign ? <View aria-hidden style={{ marginTop: -5, marginRight: -4 }}><Cell width={46} fill={accent.cell.fill} line={accent.cell.line} shadow={accent.cell.shadow}><Icon name={sign} size={21} color={accent.cell.mark} /></Cell></View> : null}
      <View style={styles.fill}>
        <FitTitle key={title} title={title!} size={sizes.title} color={hero ? '#FFFFFF' : undefined} end={premium ? <View testID="lock" aria-hidden><Icon name="lock" size={14} color={hero ? '#FFFFFF' : accent.strong} /></View> : null} />
        {note?.(hero ? '#FFFFFF' : accent.strong)}
        {audience ? <Audience of={audience} locked={locked} color={hero ? '#FFFFFF' : accent.strong} /> : null}
      </View>
      {action}
    </View>
  ) : null;
  const reload = () => loads.forEach((q) => void q.refetch());
  const content = failed ? (
    <Card>
      <T>{errorMessage(failed.error)}</T>
      <Button label="Try again" kind="soft" onPress={reload} />
    </Card>
  ) : pending ? (
    <ActivityIndicator color={accent.strong} style={{ marginTop: space.xxl }} accessibilityLabel="Loading" />
  ) : children;
  if (use(Inline)) {
    return (
      <View style={{ gap: space.m }}>
        {audience || (action && !root) ? <View style={styles.titleRow}><View style={styles.fill}>{audience ? <Audience of={audience} locked={locked} color={accent.strong} /> : null}</View>{root ? null : action}</View> : null}
        {content}
      </View>
    );
  }
  const top = root && (!hero || header === 'straight') ? space.l : space.s;
  const room = snug && seen && head ? seen - head - (hero ? 0 : gap + 4) - top - under : 0;
  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={root ? 0 : 90}>
      {hero ? <><LightStatusBar /><View style={{ height: insets.top, backgroundColor: accent.deep }} /></> : root ? <View style={{ height: insets.top }} /> : null}
      <PinScroll
        style={styles.fill}
        contentContainerStyle={fill && styles.tall}
        onLayout={snug ? (e) => setSeen(e.nativeEvent.layout.height) : undefined}
        keyboardShouldPersistTaps="handled"
        refreshControl={loads.length ? <RefreshControl refreshing={false} onRefresh={reload} tintColor={hero ? '#FFFFFF' : accent.strong} colors={[accent.strong]} /> : undefined}
      >
        {hero ? (
          <View onLayout={(e) => setHead(e.nativeEvent.layout.height)}>
            <View style={[styles.hero, { backgroundColor: accent.deep }, header === 'straight' && styles.heroStraight]}>
              <View style={styles.heroInner}>{heading}</View>
            </View>
            {header === 'straight' ? null : <Waves accent={accent} still={header === 'still'} />}
          </View>
        ) : null}
        <View style={[styles.page, { gap: root ? gap + 4 : space.l, paddingHorizontal: root ? page : space.l }, root && { paddingTop: top }, fill && styles.tall, fill && (onBar || snug) && { paddingBottom: under }]}>
          {hero ? null : heading}
          <Room value={room}>{content}</Room>
        </View>
      </PinScroll>
    </KeyboardAvoidingView>
  );
}

/** In a pop-up over Home, only what someone needs most: the rest is on its page. */
export const Brief = createContext(false);
/** What a page is about, for the cell in front of its title. */
export const Sign = createContext<IconName | null>(null);

/** Inside something that already has a title and a background of its own, a card is only what is in it. */
export const Bare = createContext(false);

export function Card({ children, style, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; tint?: boolean }) {
  const styles = useStyles();
  const accent = useAccent();
  const { corner, cards, mode, colors } = useLook();
  if (use(Bare)) return <Bare value={false}><View style={{ gap: space.m }}>{children}</View></Bare>;
  return (
    <View style={[styles.card, rounded(corner), { borderWidth: 1, borderColor: colors.line }, mode === 'light' && { boxShadow: lift }, cards === 'outline' && { borderWidth: 1.5, borderColor: accent.soft }, tint && accent.glaze, style]}>{children}</View>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const styles = useStyles();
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

export function Button({ label, name = label, onPress, kind = 'solid', icon, busy, disabled, small, premium }: {
  label: string; /** For screen readers, if the label says too little on its own. */ name?: string;
  onPress: () => void;
  kind?: 'solid' | 'soft' | 'plain' | 'danger';
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  small?: boolean;
  /** Shows a tiny lock: this will belong to the paid plan. */
  premium?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const color = { solid: accent.on, soft: accent.strong, plain: accent.strong, danger: colors.danger }[kind];
  const background = { solid: accent.solid, soft: { backgroundColor: accent.soft }, plain: null, danger: null }[kind];
  const off = busy || disabled;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityHint={premium ? 'Premium' : undefined}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      hitSlop={small ? 4 : 0}
      style={[styles.button, small && styles.buttonSmall, background, { opacity: disabled ? 0.45 : 1 }]}
    >
      {busy ? <ActivityIndicator color={color} size="small" /> : icon ? <Icon name={icon} size={18} color={color} /> : null}
      <T strong size={small ? 14 : 16} color={color} style={{ textAlign: 'center' }}>{label}</T>
      {premium ? <Icon name="lock" size={small ? 11 : 13} color={color} /> : null}
    </Press>
  );
}

export function IconButton({ name, label, onPress, color }: { name: IconName; label: string; onPress: () => void; color?: string }) {
  const styles = useStyles();
  const accent = useAccent();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }]}>
      <Icon name={name} color={color ?? accent.strong} />
    </Pressable>
  );
}

/** A tappable line in a list. Put several inside a <List>. */
export function Row({ title, lines, detail, icon, tone, danger, onPress, href, right, done, below, apart, lit }: {
  title: string;
  /** For things that can't be undone. */
  danger?: boolean;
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
  /** Something else to tap, under the text. */
  apart?: ReactNode;
  /** It can't wait. */
  lit?: boolean;
}) {
  const light = useLit();
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const paint = useTint();
  const tint = danger ? { strong: colors.danger, soft: colors.dangerSoft } : tone ? paint(tone) : accent;
  const press = onPress ?? (href ? () => router.push(href) : undefined);
  const content = (
    <>
      {icon ? <View style={[styles.rowIcon, { backgroundColor: tint.soft }]}><Icon name={icon} size={19} color={tint.strong} /></View> : null}
      <View style={styles.fill}>
        <T kind="label" color={danger ? colors.danger : undefined} numberOfLines={lines} style={done ? styles.done : null}>{title}</T>
        {detail ? <T kind="small" numberOfLines={2}>{detail}</T> : null}
        {below}
      </View>
      {right ?? (press ? <Icon name="chevron-right" size={18} color={colors.muted} /> : null)}
    </>
  );
  if (!press) return <View style={styles.row}>{content}</View>;
  if (apart) {
    return (
      <View testID={lit ? 'lit' : undefined} style={[styles.row, lit && light]}>
        <View style={styles.fill}>
          <Pressable accessibilityRole="button" onPress={press} style={({ pressed }) => pressed && { opacity: 0.6 }}>
            <T kind="label" numberOfLines={lines} style={done ? styles.done : null}>{title}</T>
            {detail ? <T kind="small" numberOfLines={2}>{detail}</T> : null}
            {below}
          </Pressable>
          {apart}
        </View>
        {right}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" onPress={press} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      {content}
    </Pressable>
  );
}

export function List({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Card style={styles.list}>{children}</Card>;
}

/** Ticks at once, while `onPress` is still saving. Falls back to `checked` if saving fails. */
export function Checkbox({ checked, label, onPress, small, asks, ring }: {
  checked: boolean; label: string; onPress: () => unknown; small?: boolean;
  /** Shown instead of an empty circle: how far it is. */ ring?: ReactNode;
  /** Asks something first, so it isn't ticked yet. */
  asks?: boolean;
}) {
  const styles = useStyles();
  const accent = useAccent();
  const { planColors } = useLook();
  const [next, setNext] = useState<boolean | null>(null);
  const [ticks, setTicks] = useState(0);
  const on = next ?? checked;
  const scale = useSharedValue(1);
  const bounce = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const press = async () => {
    if (next !== null) return;
    if (asks) { tick(); return onPress(); }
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
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => void press()}
      hitSlop={small ? 6 : 0} style={[styles.checkHit, small && styles.checkHitSmall, Boolean(ring) && { marginLeft: 0 }]}>
      <Burst count={ticks} colors={Object.values(planColors).map((c) => c.fill)} />
      {ring && !on ? ring : <Animated.View style={[styles.check, small && styles.checkSmall, { borderColor: accent.strong }, on && accent.solid, on && { borderColor: accent.fill }, bounce]}>
        {on ? <Icon name="check" size={small ? 14 : 16} color={accent.on} /> : null}
      </Animated.View>}
    </Pressable>
  );
}

export function Progress({ done, total, tone, label = `${done} of ${total} done` }: { done: number; total: number; tone: Tone; label?: string }) {
  const styles = useStyles();
  const { strong } = useTint()(tone);
  const width = useSharedValue(0);
  const share = total ? Math.min(1, done / total) : 0;
  useEffect(() => { width.set(withDelay(150, withTiming(share, { duration: 700 }))); }, [share, width]);
  const style = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View style={[styles.track, { backgroundColor: `${strong}26` }]} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <Animated.View style={[styles.bar, { backgroundColor: strong }, style]} />
    </View>
  );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.empty}>
      <T color={colors.muted}>{text}</T>
      {action}
    </View>
  );
}

export function Bullets({ items, style }: { items: string[]; style?: StyleProp<TextStyle> }) {
  const styles = useStyles();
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

const useStyles = themed((colors) => ({
  fill: { flex: 1 },
  tall: { flexGrow: 1 },
  hero: { paddingTop: space.l, paddingBottom: space.s, marginTop: -600, borderTopWidth: 0 },
  heroInner: { marginTop: 600, width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: space.l },
  heroStraight: { paddingBottom: space.l },
  page: { paddingTop: space.s, paddingBottom: 112, width: '100%', maxWidth: 680, alignSelf: 'center' },
  fit: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  fitText: { flexShrink: 1 },
  measureClip: { position: 'absolute', left: 0, right: 0, top: 0, height: 0, overflow: 'hidden', opacity: 0, pointerEvents: 'none' },
  measure: { width: 2000, flexDirection: 'row' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.m },
  audience: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  card: { backgroundColor: colors.surface, padding: space.l, gap: space.m },
  list: { paddingVertical: space.xs, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 56, paddingVertical: space.s },
  rowIcon: { width: 40, height: 40, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center' },
  done: { textDecorationLine: 'line-through', color: colors.muted },
  button: { minHeight: 48, borderRadius: radius.pill, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  buttonSmall: { minHeight: 38, paddingHorizontal: space.m },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  checkHit: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  check: { width: 27, height: 27, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  checkHitSmall: { width: 26, height: 28, marginLeft: 0 },
  checkSmall: { width: 22, height: 22, borderRadius: 11 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', marginTop: space.s },
  bar: { height: 10, borderRadius: 5 },
  empty: { gap: space.m, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
}));
