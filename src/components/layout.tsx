import { useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSettings } from '@/features/account/session';
import { success, tick } from '@/lib/haptics';
import type { ChartStyle, Placed } from '@/lib/types';
import { colors, radius, space, type Area, type Tone } from '@/theme';
import { arrangeAll, move, rows, type Template } from './arrange';
import { CardTone } from './board';
import { chartStyles } from './chart';
import { Chips, Sheet } from './forms';
import { Moving, Press } from './motion';
import { railWidth } from './tab-bar';
import { Button, Card, Icon, T, useAccent, useLook, type IconName } from './ui';

/** A card that people can put on a page. */
export interface Widget {
  title: string;
  icon: IconName;
  /** Charts are told which style to use. */
  node: ReactNode | ((chart: ChartStyle) => ReactNode);
  /** Needs the full width to work. */
  full?: boolean;
}

const templates: { value: Template; label: string; icon: IconName }[] = [
  { value: 'pairs', label: 'Side by side', icon: 'columns' }, { value: 'single', label: 'One column', icon: 'square' },
  { value: 'focus', label: 'Focus: three open', icon: 'target' }, { value: 'open', label: 'Unfold all', icon: 'maximize-2' },
];

/**
 * A page made of cards that each person arranges for themselves. Returns the page itself and the button
 * for its header that starts arranging. `widgets` holds what is possible, `standard` what is there at first.
 * `quiet` folds up every card but that one, until the page is arranged.
 */
export function useLayout(area: Area, widgets: Record<string, Widget | false>, standard: Placed[], quiet?: string): { arrange: ReactNode; page: ReactNode } {
  const { settings, change } = useSettings();
  const { width, fontScale } = useWindowDimensions();
  const [draft, setDraft] = useState<Placed[] | null>(null);
  const [options, setOptions] = useState<string | null>(null);
  const { gap, corner, tabs } = useLook();
  const saved = Array.isArray(settings.layouts[area]) ? settings.layouts[area] : standard;
  const cards = draft ?? saved;
  const seen = (id: string) => Boolean(widgets[id]);
  const shown = cards.filter((c) => seen(c.id));
  const room = width - (tabs === 'left' || tabs === 'right' ? railWidth : 0);
  const narrow = room / fontScale < 330;
  const isWide = (c: Placed) => narrow || Boolean(c.wide) || Boolean((widgets[c.id] as Widget).full);
  const edit = (id: string, values: Partial<Placed>) => { tick(); setDraft(cards.map((c) => (c.id === id ? { ...c, ...values } : c))); };
  const done = async () => {
    if (!draft || !await change({ layouts: { ...settings.layouts, [area]: draft } })) return;
    success();
    setDraft(null);
  };

  const styleOf = (card: Placed) => card.chart ?? 'ring';
  const place = (card: Placed) => {
    const widget = widgets[card.id] as Widget;
    const node = <CardTone value={card.tone}>{typeof widget.node === 'function' ? widget.node(styleOf(card)) : widget.node}</CardTone>;
    if (!draft) return <View key={card.id}>{card.folded || (quiet && card.id !== quiet) ? <Folded widget={widget} tone={card.tone}>{node}</Folded> : node}</View>;
    const at = shown.indexOf(card);
    return (
      <Moving key={card.id}>
        <View style={[styles.editing, { borderRadius: corner }]}>
          <T kind="label" numberOfLines={1}>{widget.title}</T>
          <View style={styles.tools}>
            <Tool icon="arrow-up" label={`Move ${widget.title} up`} disabled={at === 0} onPress={() => { tick(); setDraft(move(cards, card.id, -1, seen)); }} />
            <Tool icon="arrow-down" label={`Move ${widget.title} down`} disabled={at === shown.length - 1} onPress={() => { tick(); setDraft(move(cards, card.id, 1, seen)); }} />
            <Tool icon="settings" label={`Options for ${widget.title}`} onPress={() => { tick(); setOptions(card.id); }} />
            <Tool icon="x" label={`Take ${widget.title} off`} onPress={() => { tick(); setDraft(cards.filter((c) => c !== card)); }} />
          </View>
          {card.folded ? <T kind="small">Folded up</T>
            : <View style={[styles.preview, typeof widget.node === 'function' && { maxHeight: undefined }]} aria-hidden importantForAccessibility="no-hide-descendants">{node}</View>}
        </View>
      </Moving>
    );
  };

  const optionSheet = () => {
    const card = shown.find((c) => c.id === options);
    if (!draft || !card) return null;
    const widget = widgets[card.id] as Widget;
    const chart = typeof widget.node === 'function' ? widget.node : null;
    return (
      <Sheet title={widget.title} onClose={() => setOptions(null)}>
        {chart ? (
          <>
            <View style={{ pointerEvents: 'none' }} aria-hidden importantForAccessibility="no-hide-descendants">{chart(styleOf(card))}</View>
            {chartStyles.map((group) => (
              <View key={group.label} style={{ gap: 6 }}>
                <T kind="label">{group.label}</T>
                <View style={styles.styles} accessibilityRole="radiogroup" accessibilityLabel={group.label}>
                  {group.styles.map((s) => <Choice key={s.value} icon={s.icon} label={s.label} on={styleOf(card) === s.value} onPress={() => edit(card.id, { chart: s.value })} />)}
                </View>
              </View>
            ))}
          </>
        ) : null}
        {widget.full || narrow ? null : (
          <Chips label="Width" options={[{ value: false, label: 'Half' }, { value: true, label: 'Full' }]} value={Boolean(card.wide)} onChange={(wide) => edit(card.id, { wide })} />
        )}
        <Chips label="On the page" options={[{ value: false, label: 'Open' }, { value: true, label: 'Folded up' }]} value={Boolean(card.folded)} onChange={(folded) => edit(card.id, { folded })} />
        {widget.full ? null : <TonePicker value={card.tone} onChange={(tone) => edit(card.id, { tone })} />}
        <Button label="Back to the page" onPress={() => setOptions(null)} />
      </Sheet>
    );
  };

  const off = Object.entries(widgets).filter((entry): entry is [string, Widget] => Boolean(entry[1]) && !cards.some((c) => c.id === entry[0]));
  return {
    arrange: draft ? null : (
      <ArrangeButton onPress={() => { tick(); setDraft(saved); }} />
    ),
    page: (
      <>
        {draft ? (
          <Card>
            <T kind="heading">Make this page yours</T>
            <T kind="small">Move cards or take them off. The cog has more: width, colour, folding and chart styles. Only your own app changes.</T>
            <View style={styles.styles}>
              {templates.map((t) => <Choice key={t.value} action icon={t.icon} label={t.label} onPress={() => { tick(); setDraft(arrangeAll(cards, t.value, seen)); }} />)}
            </View>
            <Button label="Done" onPress={() => void done()} />
            <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
              <Button small kind="plain" label="Start again" onPress={() => { tick(); setDraft(standard); }} />
              <Button small kind="plain" label="Cancel" onPress={() => setDraft(null)} />
            </View>
          </Card>
        ) : null}
        {rows(shown, isWide).map((row) => ('wide' in row ? place(row.wide) : (
          <View key={row.left[0].id} style={{ flexDirection: 'row', gap }}>
            <View style={{ flex: 1, gap }}>{row.left.map(place)}</View>
            <View style={{ flex: 1, gap }}>{row.right.map(place)}</View>
          </View>
        )))}
        {!draft && !shown.length ? <Card><T>Nothing here yet. Tap the sliders at the top to choose your cards.</T></Card> : null}
        {draft && off.length ? (
          <Card>
            <T kind="heading">Add a card</T>
            <View style={styles.styles}>
              {off.map(([id, w]) => (
                <Choice key={id} icon={w.icon} label={w.title} name={`Add ${w.title}`} action onPress={() => { tick(); setDraft([...cards, { id }]); }} />
              ))}
            </View>
          </Card>
        ) : null}
        {draft ? <Button label="Done" onPress={() => void done()} /> : null}
        {optionSheet()}
      </>
    ),
  };
}

function ArrangeButton({ onPress }: { onPress: () => void }) {
  const accent = useAccent();
  const { header } = useLook();
  return (
    <Press accessibilityRole="button" accessibilityLabel="Arrange this page" hitSlop={6} onPress={onPress} style={styles.arrange}>
      <Icon name="sliders" size={20} color={header === 'light' ? accent.strong : '#FFFFFF'} />
    </Press>
  );
}

/** Only the title of a card, until someone wants to see the rest. */
function Folded({ widget, tone, children }: { widget: Widget; tone?: Tone; children: ReactNode }) {
  const accent = useAccent();
  const { corner, pad, tones } = useLook();
  const [open, setOpen] = useState(false);
  const colour = tone && tones[tone] ? tones[tone] : accent;
  return (
    <View style={{ gap: 4 }}>
      <Press accessibilityRole="button" accessibilityLabel={`${open ? 'Fold up' : 'Unfold'} ${widget.title}`} accessibilityState={{ expanded: open }} onPress={() => { tick(); setOpen(!open); }}
        style={[styles.folded, { borderRadius: corner, paddingHorizontal: pad, backgroundColor: colour.soft }]}>
        <Icon name={widget.icon} size={17} color={colour.strong} />
        <T kind="label" size={14} color={colour.strong} numberOfLines={2} style={{ flex: 1 }}>{widget.title}</T>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={17} color={colour.strong} />
      </Press>
      {open ? children : null}
    </View>
  );
}

function TonePicker({ value, onChange }: { value?: Tone; onChange: (tone?: Tone) => void }) {
  const { tones } = useLook();
  const choices: { tone?: Tone; name: string }[] = [{ name: 'Its own colour' }, ...(Object.keys(tones) as Tone[]).map((tone, i) => ({ tone, name: `Colour ${i + 1}` }))];
  return (
    <View style={{ gap: space.s }}>
      <T kind="label">Colour</T>
      <View style={styles.styles} accessibilityRole="radiogroup" accessibilityLabel="Colour">
        {choices.map(({ tone, name }) => (
          <Press key={name} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: value === tone }} aria-checked={value === tone} onPress={() => onChange(tone)}
            style={[styles.tone, tone ? { backgroundColor: tones[tone].soft, borderColor: value === tone ? tones[tone].strong : 'transparent' } : { backgroundColor: colors.surface, borderColor: value ? colors.line : colors.ink }]}>
            {tone ? <View style={[styles.toneDot, { backgroundColor: tones[tone].strong }]} /> : <Icon name="rotate-ccw" size={16} />}
          </Press>
        ))}
      </View>
    </View>
  );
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

/** A small option with an icon: one of several to choose from, or an `action` that does something at once. */
function Choice({ icon, label, name = label, on, action, onPress }: { icon: IconName; label: string; name?: string; on?: boolean; action?: boolean; onPress: () => void }) {
  const accent = useAccent();
  return (
    <Press accessibilityRole={action ? 'button' : 'radio'} accessibilityLabel={name} accessibilityState={action ? undefined : { checked: on }} aria-checked={action ? undefined : on}
      onPress={onPress} style={[styles.choice, { backgroundColor: on ? accent.strong : accent.soft }]}>
      <Icon name={icon} size={15} color={on ? '#FFFFFF' : accent.strong} />
      <T kind="small" color={on ? '#FFFFFF' : colors.ink}>{label}</T>
    </Press>
  );
}

const styles = StyleSheet.create({
  arrange: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: space.xs },
  editing: { gap: space.s, padding: space.s, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.muted, backgroundColor: 'rgba(255, 255, 255, 0.88)' },
  tools: { flexDirection: 'row', gap: 4 },
  tool: { flex: 1, maxWidth: 56, height: 36, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center' },
  styles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.m, borderRadius: radius.pill },
  folded: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingVertical: 6 },
  tone: { width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  toneDot: { width: 18, height: 18, borderRadius: 9 },
  preview: { maxHeight: 120, overflow: 'hidden', opacity: 0.75, pointerEvents: 'none', borderRadius: radius.m },
});
