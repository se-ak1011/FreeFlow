import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tick } from '@/lib/haptics';
import type { Placed } from '@/lib/types';
import { radius, space, type Tone } from '@/theme';
import { arrangeAll, move, rows, type Arrangement } from './arrange';
import { chartStyles } from './chart';
import { Group } from './forms';
import type { Widget } from './layout';
import { themed, useColors, useTint } from './look';
import { Moving, Press } from './motion';
import { PageDrawing } from './page-drawing';
import { cardSpaces, cardTones, follows, fromTemplate, pageTemplates, type PageKey } from './templates';
import { Button, Icon, List, Row, T, useAccent, useLook, type IconName } from './ui';

type Widgets = Record<string, Widget | false>;
const everything: { value: Arrangement; label: string; icon: IconName }[] = [
  { value: 'pairs', label: 'Side by side', icon: 'columns' }, { value: 'single', label: 'One column', icon: 'square' },
  { value: 'focus', label: 'Focus: three open', icon: 'target' }, { value: 'open', label: 'Unfold all', icon: 'maximize-2' },
];
const charts = chartStyles.flatMap((group) => group.styles);

/** What goes for the whole app, on a page of its own. */
const wider = [
  { page: 'home', title: 'Home', detail: 'What’s in your day, or your own cards', icon: 'grid' }, { page: 'colours', title: 'Colours', detail: 'Three of your own', icon: 'droplet' },
  { page: 'shapes', title: 'Shapes', detail: 'Tops, cards, corners and space', icon: 'square' }, { page: 'tabs', title: 'Tabs', detail: 'Where they are, and in which order', icon: 'layout' },
  { page: 'rest', title: 'Calendar, clock and shopping', detail: 'What they open with', icon: 'clock' },
] as const;

/** Behind the three lines at the top of a page: its cards as simple tiles, tools for the tile you tapped, and the way to what goes for the whole app. */
export function Arranger({ page, widgets, start, narrow, onSave, onClose }: {
  page: PageKey; widgets: Widgets; start: Placed[]; narrow: boolean; onSave: (cards: Placed[]) => void; onClose: () => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { mode, colors: { line } } = useLook();
  const accent = useAccent();
  const [cards, setCards] = useState(start);
  const seen = (id: string) => Boolean(widgets[id]);
  const full = (id: string) => Boolean((widgets[id] as Widget | undefined)?.full);
  const shown = cards.filter((c) => seen(c.id));
  const [picked, setPicked] = useState<string | undefined>(shown[0]?.id);
  const at = Math.max(0, shown.findIndex((c) => c.id === picked));
  const card = shown[at] as Placed | undefined;
  const set = (next: Placed[]) => { tick(); setCards(next); };
  const isWide = (c: Placed) => narrow || Boolean(c.wide) || full(c.id);
  const off = Object.entries(widgets).filter((entry): entry is [string, Widget] => Boolean(entry[1]) && !cards.some((c) => c.id === entry[0]));
  const tile = (c: Placed) => <Tile key={c.id} card={c} widget={widgets[c.id] as Widget} on={c.id === card?.id} onPress={() => { tick(); setPicked(c.id); }} />;
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.screen, { backgroundColor: accent.page, paddingTop: insets.top }]}>
        <View style={styles.head}>
          <Button small kind="plain" label="Cancel" onPress={onClose} />
          <T kind="heading" size={18} numberOfLines={1} style={styles.headTitle}>Personalise</T>
          <Button small label="Done" onPress={() => onSave(cards)} />
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
          <Group title={shown.length ? 'Your cards: tap one to change it' : 'Your cards'}>
            <View style={{ gap: space.s }} accessibilityRole="radiogroup" accessibilityLabel="Your cards">
              {rows(shown, isWide).map((row) => ('wide' in row ? tile(row.wide) : (
                <View key={row.left[0].id} style={{ flexDirection: 'row', gap: space.s }}>
                  <View style={styles.column}>{row.left.map(tile)}</View>
                  <View style={styles.column}>{row.right.map(tile)}</View>
                </View>
              )))}
              {shown.length ? null : <T kind="small" style={{ paddingHorizontal: space.s }}>This page is empty. Add cards below.</T>}
            </View>
          </Group>
          {off.length ? (
            <Group title="Add a card">
              <View style={styles.wrap}>
                {off.map(([id, w]) => <Pill key={id} icon="plus" label={w.title} name={`Add ${w.title}`} onPress={() => { set([...cards, { id }]); setPicked(id); }} />)}
              </View>
            </Group>
          ) : null}
          {shown.length && page !== 'start' ? (
            <Group title="All cards at once">
              <View style={styles.wrap}>
                {everything.filter((t) => t.value === 'focus' || t.value === 'open' || !shown.every((c) => full(c.id))).map((t) => <Pill key={t.value} icon={t.icon} label={t.label} onPress={() => set(arrangeAll(cards, t.value, seen))} />)}
              </View>
            </Group>
          ) : null}
          <Group title="Or start from">
            <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Start from">
              {pageTemplates[page].filter((t) => !t.needs || seen(t.needs) || widgets[t.needs]).map((t) => {
                const on = follows(cards, t, seen, full);
                return (
                  <Press key={t.label} accessibilityRole="radio" accessibilityLabel={t.label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { const next = fromTemplate(cards, t); set(next); setPicked(next.find((c) => seen(c.id))?.id); }}
                    style={[styles.template, { borderColor: on ? accent.strong : line }]}>
                    <PageDrawing cards={t.cards} />
                    <T strong={on} size={12.5} style={{ textAlign: 'center' }}>{t.label}</T>
                  </Press>
                );
              })}
            </View>
          </Group>
          <Group title="For the whole app">
            <List>{wider.map((w) => <Row key={w.page} icon={w.icon} title={w.title} detail={w.detail} onPress={() => { onClose(); router.push(`/personal?page=${w.page}`); }} />)}</List>
          </Group>
        </ScrollView>
        {card ? (
          <Tools key={card.id} card={card} widget={widgets[card.id] as Widget} first={at === 0} last={at === shown.length - 1} fixedWidth={narrow || full(card.id)} foldable={page !== 'start'} bottom={insets.bottom}
            onMove={(step) => { setPicked(card.id); set(move(cards, card.id, step, seen)); }}
            onChange={(values) => { setPicked(card.id); set(cards.map((c) => (c.id === card.id ? { ...c, ...values } : c))); }}
            onRemove={() => { setPicked((shown[at + 1] ?? shown[at - 1])?.id); set(cards.filter((c) => c.id !== card.id)); }} />
        ) : null}
      </View>
    </Modal>
  );
}

function useCardColour(card: Placed) {
  return useTint()(cardTones[card.id], card.tone, cardSpaces[card.id] ?? card.id);
}

function Tile({ card, widget, on, onPress }: { card: Placed; widget: Widget; on: boolean; onPress: () => void }) {
  const styles = useStyles();
  const colour = useCardColour(card);
  const [height, setHeight] = useState(0);
  const chart = !card.folded && typeof widget.node === 'function' ? widget.node(card.chart ?? 'ring') : null;
  return (
    <Moving>
      <Press accessibilityRole="radio" accessibilityLabel={`${widget.title}${card.folded ? ', folded up' : ''}`} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress}
        style={[styles.tile, card.folded && styles.tileFolded, { backgroundColor: colour.soft, borderColor: on ? colour.strong : colour.soft }]}>
        <View style={styles.tileHead}>
          <Icon name={widget.icon} size={16} color={colour.strong} />
          <T kind="label" size={14} color={colour.strong} numberOfLines={2} style={{ flex: 1 }}>{widget.title}</T>
          {card.folded ? <Icon name="chevron-down" size={16} color={colour.strong} /> : null}
        </View>
        {chart ? <View style={[styles.chart, { height: height / 2 }]} aria-hidden importantForAccessibility="no-hide-descendants"><View style={styles.chartInner} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>{chart}</View></View> : null}
      </Press>
    </Moving>
  );
}

function Tools({ card, widget, first, last, fixedWidth, foldable, bottom, onMove, onChange, onRemove }: {
  card: Placed; widget: Widget; first: boolean; last: boolean; fixedWidth: boolean; /** On Home every space is a tile already. */ foldable: boolean; bottom: number;
  onMove: (step: -1 | 1) => void; onChange: (values: Partial<Placed>) => void; onRemove: () => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const { tones } = useLook();
  const accent = useAccent();
  const { title } = widget;
  const colour = useCardColour(card);
  const choices: { tone?: Tone; name: string }[] = [{ name: 'Its own colour' }, ...(Object.keys(tones) as Tone[]).map((tone, i) => ({ tone, name: `Colour ${i + 1}` }))];
  return (
    <View style={[styles.tools, { paddingBottom: bottom + space.m }]}>
      <View style={styles.tileHead}>
        <Icon name={widget.icon} size={18} color={colour.strong} />
        <T kind="heading" size={17} numberOfLines={1} style={{ flex: 1 }}>{title}</T>
      </View>
      <View style={{ flexDirection: 'row' }}>
        <Tool icon="arrow-up" text="Up" label={`Move ${title} up`} disabled={first} onPress={() => onMove(-1)} />
        <Tool icon="arrow-down" text="Down" label={`Move ${title} down`} disabled={last} onPress={() => onMove(1)} />
        {fixedWidth ? null : <Tool icon={card.wide ? 'columns' : 'square'} text={card.wide ? 'Half' : 'Full'} label={`Make ${title} ${card.wide ? 'half' : 'full'} width`} onPress={() => onChange({ wide: !card.wide })} />}
        {foldable ? <Tool icon={card.folded ? 'maximize-2' : 'minimize-2'} text={card.folded ? 'Unfold' : 'Fold'} label={`${card.folded ? 'Unfold' : 'Fold'} ${title}`} onPress={() => onChange({ folded: !card.folded })} /> : null}
        <Tool icon="trash-2" text="Take off" label={`Take ${title} off`} onPress={onRemove} />
      </View>
      {typeof widget.node === 'function' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel="Chart">
          {charts.map((s) => <Pill key={s.value} icon={s.icon} label={s.label} on={(card.chart ?? 'ring') === s.value} onPress={() => onChange({ chart: s.value })} />)}
        </ScrollView>
      ) : widget.full && !widget.colour ? null : (
        <View style={styles.tones} accessibilityRole="radiogroup" accessibilityLabel="Colour">
          {choices.map(({ tone, name }) => {
            const on = card.tone === tone;
            return (
              <Press key={name} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange({ tone })}
                style={[styles.tone, { borderColor: on ? colors.ink : 'transparent' }]}>
                <View style={[styles.toneFill, { backgroundColor: tone ? tones[tone].strong : accent.soft }]}>{tone ? null : <Icon name="rotate-ccw" size={14} />}</View>
              </Press>
            );
          })}
        </View>
      )}
    </View>
  );
}

function Tool({ icon, text, label, disabled, onPress }: { icon: IconName; text: string; label: string; disabled?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const accent = useAccent();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.tool, { opacity: disabled ? 0.35 : 1 }]}>
      <Icon name={icon} size={20} color={accent.strong} />
      <T size={12.5} numberOfLines={1}>{text}</T>
    </Press>
  );
}

/** A small choice with an icon. Without `on` it does something at once. */
function Pill({ icon, label, name = label, on, onPress }: { icon: IconName; label: string; name?: string; on?: boolean; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const action = on === undefined;
  return (
    <Press accessibilityRole={action ? 'button' : 'radio'} accessibilityLabel={name} accessibilityState={action ? undefined : { checked: on }} aria-checked={on}
      onPress={onPress} style={[styles.pill, on ? accent.solid : { backgroundColor: accent.soft }]}>
      <Icon name={icon} size={15} color={on ? accent.on : accent.strong} />
      <T kind="small" color={on ? accent.on : colors.ink}>{label}</T>
    </Press>
  );
}

const useStyles = themed((colors) => ({
  screen: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, paddingVertical: space.s, gap: space.s },
  headTitle: { flex: 1, textAlign: 'center' },
  content: { padding: space.l, paddingTop: space.s, gap: space.xl, width: '100%', maxWidth: 680, alignSelf: 'center' },
  column: { flex: 1, gap: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  template: { flexGrow: 1, flexBasis: '28%', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.s, gap: space.s, borderRadius: radius.s, borderWidth: 1.5, backgroundColor: colors.surface },
  tile: { minHeight: 54, justifyContent: 'center', gap: space.s, paddingHorizontal: space.m, paddingVertical: space.s, borderRadius: 16, borderWidth: 2.5 },
  tileFolded: { minHeight: 40, paddingVertical: 4 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  // The real chart at half its size.
  chart: { overflow: 'hidden', borderRadius: radius.s, backgroundColor: colors.surface, pointerEvents: 'none' },
  chartInner: { position: 'absolute', top: 0, left: 0, width: '200%', transform: [{ scale: 0.5 }], transformOrigin: 'top left' },
  tools: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: space.l, paddingTop: space.l, gap: space.m, width: '100%', maxWidth: 680, alignSelf: 'center', boxShadow: '0 -4px 18px rgba(35, 26, 58, 0.14)' },
  tool: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 4 },
  tones: { flexDirection: 'row', justifyContent: 'space-between' },
  tone: { width: 42, height: 42, borderRadius: 21, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  toneFill: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.m, borderRadius: radius.pill },
}));
