import { useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSettings } from '@/features/account/session';
import { success, tick } from '@/lib/haptics';
import type { ChartStyle, Placed } from '@/lib/types';
import { colors, radius, space, type Area } from '@/theme';
import { move, rows } from './arrange';
import { chartStyles } from './chart';
import { Moving, Press } from './motion';
import { Button, Card, Icon, T, useAccent, type IconName } from './ui';

/** A card that people can put on a page. */
export interface Widget {
  title: string;
  icon: IconName;
  /** Charts are told which style to use. */
  node: ReactNode | ((chart: ChartStyle) => ReactNode);
  /** Needs the full width to work. */
  full?: boolean;
}

/**
 * A page made of cards that each person arranges for themselves. Returns the page itself and the button
 * for its header that starts arranging. `widgets` holds what is possible, `standard` what is there at first.
 */
export function useLayout(area: Area, widgets: Record<string, Widget | false>, standard: Placed[]): { arrange: ReactNode; page: ReactNode } {
  const { settings, change } = useSettings();
  const { width, fontScale } = useWindowDimensions();
  const [draft, setDraft] = useState<Placed[] | null>(null);
  const saved = Array.isArray(settings.layouts[area]) ? settings.layouts[area] : standard;
  const cards = draft ?? saved;
  const seen = (id: string) => Boolean(widgets[id]);
  const shown = cards.filter((c) => seen(c.id));
  const narrow = width / fontScale < 330;
  const isWide = (c: Placed) => narrow || Boolean(c.wide) || Boolean((widgets[c.id] as Widget).full);
  const edit = (id: string, values: Partial<Placed>) => { tick(); setDraft(cards.map((c) => (c.id === id ? { ...c, ...values } : c))); };
  const done = async () => {
    if (!draft || !await change({ layouts: { ...settings.layouts, [area]: draft } })) return;
    success();
    setDraft(null);
  };

  const place = (card: Placed) => {
    const widget = widgets[card.id] as Widget;
    const chart = typeof widget.node === 'function';
    const style = card.chart ?? 'ring';
    const node = typeof widget.node === 'function' ? widget.node(style) : widget.node;
    if (!draft) return <View key={card.id}>{node}</View>;
    const at = shown.indexOf(card);
    return (
      <Moving key={card.id}>
        <View style={styles.editing}>
          <T kind="label" numberOfLines={1}>{widget.title}</T>
          <View style={styles.tools}>
            <Tool icon="arrow-up" label={`Move ${widget.title} up`} disabled={at === 0} onPress={() => { tick(); setDraft(move(cards, card.id, -1, seen)); }} />
            <Tool icon="arrow-down" label={`Move ${widget.title} down`} disabled={at === shown.length - 1} onPress={() => { tick(); setDraft(move(cards, card.id, 1, seen)); }} />
            {widget.full || narrow ? null : <Tool icon={card.wide ? 'minimize-2' : 'maximize-2'} label={`Make ${widget.title} ${card.wide ? 'narrow' : 'wide'}`} onPress={() => edit(card.id, { wide: !card.wide })} />}
            <Tool icon="x" label={`Take ${widget.title} off`} onPress={() => { tick(); setDraft(cards.filter((c) => c !== card)); }} />
          </View>
          {chart ? (
            <View style={styles.styles} accessibilityRole="radiogroup">
              {chartStyles.map((s) => <Choice key={s.value} icon={s.icon} label={s.label} on={style === s.value} onPress={() => edit(card.id, { chart: s.value })} />)}
            </View>
          ) : null}
          <View style={[styles.preview, chart && { maxHeight: undefined }]} aria-hidden importantForAccessibility="no-hide-descendants">{node}</View>
        </View>
      </Moving>
    );
  };

  const off = Object.entries(widgets).filter((entry): entry is [string, Widget] => Boolean(entry[1]) && !cards.some((c) => c.id === entry[0]));
  return {
    arrange: draft ? null : (
      <Press accessibilityRole="button" accessibilityLabel="Arrange this page" hitSlop={6} onPress={() => { tick(); setDraft(saved); }} style={styles.arrange}>
        <Icon name="sliders" size={20} color="#FFFFFF" />
      </Press>
    ),
    page: (
      <>
        {draft ? (
          <Card>
            <T kind="heading">Make this page yours</T>
            <T kind="small">Move cards, change their width or take them off. Only your own app changes.</T>
            <Button label="Done" onPress={() => void done()} />
            <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
              <Button small kind="plain" label="Start again" onPress={() => { tick(); setDraft(standard); }} />
              <Button small kind="plain" label="Cancel" onPress={() => setDraft(null)} />
            </View>
          </Card>
        ) : null}
        {rows(shown, isWide).map((row) => ('wide' in row ? place(row.wide) : (
          <View key={row.left[0].id} style={styles.columns}>
            <View style={styles.column}>{row.left.map(place)}</View>
            <View style={styles.column}>{row.right.map(place)}</View>
          </View>
        )))}
        {!draft && !shown.length ? <Card><T>Nothing here yet. Tap the sliders at the top to choose your cards.</T></Card> : null}
        {draft && off.length ? (
          <Card>
            <T kind="heading">Add a card</T>
            <View style={styles.styles}>
              {off.map(([id, w]) => (
                <Choice key={id} icon={w.icon} label={w.title} add onPress={() => { tick(); setDraft([...cards, { id }]); }} />
              ))}
            </View>
          </Card>
        ) : null}
        {draft ? <Button label="Done" onPress={() => void done()} /> : null}
      </>
    ),
  };
}

function Tool({ icon, label, disabled, onPress }: { icon: IconName; label: string; disabled?: boolean; onPress: () => void }) {
  const accent = useAccent();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} hitSlop={{ top: 6, bottom: 6 }} onPress={onPress}
      style={[styles.tool, { backgroundColor: accent.soft, opacity: disabled ? 0.35 : 1 }]}>
      <Icon name={icon} size={16} color={accent.strong} />
    </Press>
  );
}

function Choice({ icon, label, on, add, onPress }: { icon: IconName; label: string; on?: boolean; add?: boolean; onPress: () => void }) {
  const accent = useAccent();
  return (
    <Press accessibilityRole={add ? 'button' : 'radio'} accessibilityLabel={add ? `Add ${label}` : label} accessibilityState={add ? undefined : { checked: on }} aria-checked={add ? undefined : on}
      onPress={onPress} style={[styles.choice, { backgroundColor: on ? accent.strong : accent.soft }]}>
      <Icon name={icon} size={15} color={on ? '#FFFFFF' : accent.strong} />
      <T kind="small" color={on ? '#FFFFFF' : colors.ink}>{label}</T>
    </Press>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', gap: space.m },
  column: { flex: 1, gap: space.m },
  arrange: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: space.xs },
  editing: { gap: space.s, padding: space.s, borderRadius: radius.m, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.muted, backgroundColor: 'rgba(255, 255, 255, 0.88)' },
  tools: { flexDirection: 'row', gap: 4 },
  tool: { flex: 1, maxWidth: 56, height: 36, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center' },
  styles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.m, borderRadius: radius.pill },
  preview: { maxHeight: 120, overflow: 'hidden', opacity: 0.75, pointerEvents: 'none', borderRadius: radius.m },
});
