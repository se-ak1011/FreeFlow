import { router, type Href } from 'expo-router';
import { createContext, use, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { tick } from '@/lib/haptics';
import { radius, space, type Tone } from '@/theme';
import { themed, useColors } from './look';
import { Moving } from './motion';
import { Bare, Button, Checkbox, FitTitle, Icon, type IconName, T, useAccent, useLook } from './ui';

/** The colour someone gave a card, instead of its own. */
export const CardTone = createContext<Tone | undefined>(undefined);

/** One subject on a dashboard, where you can see and do the most common things. The title opens its full page, if it has one. */
export function BoardCard({ title, icon, tone, href, onAdd, addLabel, addsInside, onOpen, children }: {
  title: string; icon: IconName; tone: Tone; href?: Href; /** Instead of just going to `href`. */ onOpen?: () => void; onAdd?: () => void; addLabel?: string;
  /** There is a field on the card to add things, so the + is only there for the corner. */
  addsInside?: boolean;
  children: ReactNode;
}) {
  const colors = useColors();
  const styles = useStyles();
  const { tones, cards, corner, pad } = useLook();
  const go = onOpen ?? (() => router.push(href!, { withAnchor: true }));
  const chosen = use(CardTone);
  const { strong, soft, solid, glaze } = tones[chosen ?? tone] ?? tones[tone];
  if (use(Bare)) {
    return (
      <Bare value={false}>
        <View style={styles.card}>
          {children}
          {href || (onAdd && !addsInside) ? (
            <View style={styles.foot}>
              {onAdd && !addsInside ? <Button small kind="soft" icon="plus" label={addLabel!} onPress={() => { tick(); onAdd(); }} /> : null}
              {href ? <Button small kind="plain" label={`Open ${title.toLowerCase()}`} onPress={go} /> : null}
            </View>
          ) : null}
        </View>
      </Bare>
    );
  }
  const head = (
    <>
      <Icon name={icon} size={17} color={strong} />
      <FitTitle key={title} size={15.5} title={title} color={strong} end={href ? <Icon name="chevron-right" size={15} color={strong} /> : null} />
    </>
  );
  return (
    <View style={[styles.card, { borderRadius: corner, padding: pad }, cards === 'colour' ? glaze : { backgroundColor: colors.surface }, cards === 'outline' && { borderWidth: 2, borderColor: soft }]}>
      <View style={styles.head}>
        {href
          ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${title.toLowerCase()}`} hitSlop={6} onPress={go} style={styles.title}>{head}</Pressable>
          : <View style={styles.title}>{head}</View>}
        {onAdd ? (
          <Pressable accessibilityRole="button" accessibilityLabel={addLabel} hitSlop={8} onPress={() => { tick(); onAdd(); }}
            style={({ pressed }) => [styles.add, solid, pressed && { opacity: 0.6 }]}>
            <Icon name="plus" size={18} color="#FFFFFF" />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** A line on a card: a tick in front if it can be ticked, and an amount or initial at the end. */
export function Item({ title, detail, done, check, onCheck, asks, onPress, start, end }: {
  title: string; detail?: string; done?: boolean;
  /** What ticking it does, in words. */
  check?: string;
  onCheck?: () => unknown;
  /** Ticking it asks something first. */
  asks?: boolean;
  onPress?: () => void;
  /** A small picture in front. */
  start?: ReactNode;
  end?: ReactNode;
}) {
  const colors = useColors();
  const styles = useStyles();
  const text = (
    <View style={styles.text}>
      {start}
      <View style={{ flex: 1 }}>
        <T kind="small" color={done ? colors.muted : colors.ink} numberOfLines={3} style={done ? { textDecorationLine: 'line-through' } : null}>{title}</T>
        {detail ? <T kind="small" size={12} numberOfLines={2}>{detail}</T> : null}
      </View>
      {end}
    </View>
  );
  return (
    <Moving>
      <View style={styles.item}>
        {onCheck ? <Checkbox small asks={asks} checked={Boolean(done)} label={check!} onPress={onCheck} /> : null}
        {onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.6 }]}>{text}</Pressable> : text}
      </View>
    </Moving>
  );
}

/** The first few items, and the rest once you ask for them. */
export function Few<I>({ items, max = 4, children }: { items: I[]; max?: number; children: (item: I) => ReactNode }) {
  const accent = useAccent();
  const [all, setAll] = useState(false);
  const extra = items.length - max;
  return (
    <>
      {(all ? items : items.slice(0, max)).map(children)}
      {extra > 0 ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setAll(!all)}>
          <T kind="small" size={13} strong color={accent.strong}>{all ? 'Show fewer' : `Show ${extra} more`}</T>
        </Pressable>
      ) : null}
    </>
  );
}

/** The rest of a card, folded away under one line. */
export function More({ label, children }: { label: string; children: ReactNode }) {
  const styles = useStyles();
  const accent = useAccent();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} aria-expanded={open} hitSlop={6} onPress={() => { tick(); setOpen(!open); }} style={styles.more}>
        <T kind="small" size={13} strong color={accent.strong}>{label}</T>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={15} color={accent.strong} />
      </Pressable>
      {open ? children : null}
    </>
  );
}

/** Type and press return: adds something without opening anything, and stays ready for the next. */
export function QuickAdd({ label, name = label, onAdd, onType, maxLength = 200 }: {
  label: string; /** For screen readers, if the label is only an example. */ name?: string;
  onAdd: (text: string) => Promise<boolean>; /** For who also wants what isn't added yet. */ onType?: (text: string) => void; maxLength?: number;
}) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const { lettering, cards } = useLook();
  const [text, put] = useState('');
  const setText = (value: string) => { put(value); onType?.(value); };
  const add = async () => {
    const value = text.trim();
    if (!value) return;
    setText('');
    if (await onAdd(value)) tick();
    else setText(value);
  };
  return (
    <View style={[styles.quick, cards !== 'colour' && { backgroundColor: accent.page }]}>
      <TextInput accessibilityLabel={name} placeholder={label} placeholderTextColor={colors.muted} value={text} onChangeText={setText}
        maxLength={maxLength} returnKeyType="done" submitBehavior="submit" onSubmitEditing={() => void add()}
        style={[styles.input, { fontFamily: lettering.body, fontSize: 14 * lettering.bodyScale }]} />
      {text.trim() ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${name}: save`} hitSlop={8} onPress={() => void add()} style={styles.send}>
          <Icon name="arrow-up-circle" size={22} color={accent.strong} />
        </Pressable>
      ) : null}
    </View>
  );
}

export const Hint = ({ children }: { children: string }) => <T kind="small" size={13}>{children}</T>;

const useStyles = themed((colors) => ({
  card: { gap: space.s },
  foot: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  add: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, alignSelf: 'flex-start' },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s, minHeight: 32 },
  text: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: space.s, paddingVertical: 4 },
  quick: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.well, borderRadius: radius.s, paddingHorizontal: space.s },
  input: { flex: 1, minWidth: 0, minHeight: 40, outlineWidth: 0, color: colors.ink, padding: 0 },
  send: { paddingLeft: 4 },
}));
