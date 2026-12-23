import Feather from '@expo/vector-icons/Feather';
import { router, type Href } from 'expo-router';
import { createContext, use, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '@/lib/errors';
import { accents, colors, fonts, radius, space, type Accent } from '@/theme';

export type IconName = ComponentProps<typeof Feather>['name'];

const AccentContext = createContext<Accent>(accents.home);
export const AccentProvider = AccentContext;
export const useAccent = () => use(AccentContext);

const textStyles = StyleSheet.create({
  title: { fontFamily: fonts.heading, fontSize: 32, lineHeight: 38, color: colors.ink },
  heading: { fontFamily: fonts.heading, fontSize: 21, lineHeight: 27, color: colors.ink },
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
function Audience({ of, locked }: { of: 'both' | 'me' | string; locked: boolean }) {
  const accent = useAccent();
  const text = of === 'both' ? 'Shared by you both' : of === 'me' ? 'Only you can see this' : of;
  return (
    <View style={styles.audience}>
      <Icon name={locked ? 'lock' : 'users'} size={14} color={accent.strong} />
      <T kind="small" color={accent.strong} style={{ flexShrink: 1 }}>{text}</T>
    </View>
  );
}

interface LoadState { isPending: boolean; error: unknown; refetch: () => unknown; isRefetching: boolean; data: unknown }

/** Page scaffold: scrolling, keyboard, pull to refresh, loading and error states. */
export function Screen({ title, audience, locked = audience === 'me', root, action, loads = [], children }: {
  title?: string;
  audience?: string;
  /** Shows a lock instead of people next to the audience. */
  locked?: boolean;
  /** First screen of an area: no header above it, so it keeps clear of the status bar itself. */
  root?: boolean;
  action?: ReactNode;
  loads?: LoadState[];
  children: ReactNode;
}) {
  const accent = useAccent();
  const insets = useSafeAreaInsets();
  const failed = loads.find((q) => q.error && q.data === undefined);
  const pending = loads.some((q) => q.isPending);
  const reload = () => loads.forEach((q) => void q.refetch());
  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={root ? 0 : 90}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.page, root && { paddingTop: insets.top + space.l }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={loads.length ? <RefreshControl refreshing={false} onRefresh={reload} tintColor={accent.strong} /> : undefined}
      >
        {title ? (
          <View style={styles.titleRow}>
            <View style={styles.fill}>
              <T kind="title">{title}</T>
              {audience ? <Audience of={audience} locked={locked} /> : null}
            </View>
            {action}
          </View>
        ) : null}
        {failed ? (
          <Card>
            <T>{errorMessage(failed.error)}</T>
            <Button label="Try again" kind="soft" onPress={reload} />
          </Card>
        ) : pending ? (
          <ActivityIndicator color={accent.strong} style={{ marginTop: space.xxl }} accessibilityLabel="Loading" />
        ) : children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; tint?: boolean }) {
  const accent = useAccent();
  return <View style={[styles.card, tint && { backgroundColor: accent.soft, borderColor: accent.soft }, style]}>{children}</View>;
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}
    >
      {busy ? <ActivityIndicator color={color} size="small" /> : icon ? <Icon name={icon} size={18} color={color} /> : null}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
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
export function Row({ title, detail, icon, onPress, href, right, done }: {
  title: string;
  detail?: string;
  icon?: IconName;
  onPress?: () => void;
  href?: Href;
  right?: ReactNode;
  done?: boolean;
}) {
  const accent = useAccent();
  const press = onPress ?? (href ? () => router.push(href) : undefined);
  const content = (
    <>
      {icon ? <View style={[styles.rowIcon, { backgroundColor: accent.soft }]}><Icon name={icon} size={18} color={accent.strong} /></View> : null}
      <View style={styles.fill}>
        <T kind="label" style={done ? styles.done : null}>{title}</T>
        {detail ? <T kind="small" numberOfLines={2}>{detail}</T> : null}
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

export function Checkbox({ checked, label, onPress }: { checked: boolean; label: string; onPress: () => void }) {
  const accent = useAccent();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} aria-checked={checked} onPress={onPress} style={styles.checkHit}>
      <View style={[styles.check, { borderColor: accent.strong }, checked && { backgroundColor: accent.strong }]}>
        {checked ? <Icon name="check" size={15} color="#FFFFFF" /> : null}
      </View>
    </Pressable>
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
  page: { padding: space.l, paddingTop: space.s, paddingBottom: 64, gap: space.xl, width: '100%', maxWidth: 680, alignSelf: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.m },
  audience: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  card: { backgroundColor: colors.surface, borderRadius: radius.m, borderWidth: 1, borderColor: colors.line, padding: space.l, gap: space.m },
  list: { paddingVertical: space.xs, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 56, paddingVertical: space.s },
  rowIcon: { width: 36, height: 36, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center' },
  done: { textDecorationLine: 'line-through', color: colors.muted },
  button: { minHeight: 48, borderRadius: radius.pill, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  buttonText: { fontFamily: fonts.strong, fontSize: 16 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  checkHit: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  check: { width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  empty: { gap: space.m, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
});
