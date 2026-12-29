import { useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSettings } from '@/features/account/session';
import { success, tick } from '@/lib/haptics';
import type { ChartStyle, PersonalSettings, Placed } from '@/lib/types';
import { space } from '@/theme';
import { rows } from './arrange';
import { Arranger } from './arranger';
import { CardTone, Grown } from './board';
import { useTint } from './look';
import { Press } from './motion';
import { railWidth } from './tab-bar';
import { renew } from './renew';
import { Lock } from './premium';
import { cardSpaces, cardTones, pageTemplates, type PageKey } from './templates';
import { rounded } from './organic';
import { Card, Icon, T, useAccent, useLook, type IconName } from './ui';

/** A card that people can put on a page. */
export interface Widget {
  title: string;
  icon: IconName;
  /** Charts are told which style to use. */
  node: ReactNode | ((chart: ChartStyle) => ReactNode);
  /** Needs the full width to work. */
  full?: boolean;
  /** Can have another colour, although it is as wide as the page. */
  colour?: boolean;
}

/** The cards on a page, in the order this person gave them. */
export const cardsOf = (layouts: PersonalSettings['layouts'], area: PageKey): Placed[] =>
  (Array.isArray(layouts[area]) ? renew(area, layouts[area]) : pageTemplates[area][0].cards);

/**
 * A page made of cards that each person arranges for themselves. Returns the page itself and the button
 * for its header that starts arranging. `widgets` holds what is possible; at first the page follows its first template.
 * `quiet` folds up every card but that one. `draw` shows the cards in another way than as a page of cards.
 */
export function useLayout(area: PageKey, widgets: Record<string, Widget | false>, quiet?: string, draw?: (cards: Placed[]) => ReactNode): { arrange: ReactNode; page: ReactNode } {
  const { settings, change } = useSettings();
  const { width, fontScale } = useWindowDimensions();
  const [arranging, setArranging] = useState(false);
  const [grown, setGrown] = useState<string[]>([]);
  const { gap, tabs } = useLook();
  const cards = cardsOf(settings.layouts, area);
  const shown = cards.filter((c) => widgets[c.id]);
  const room = width - (tabs === 'left' || tabs === 'right' ? railWidth : 0);
  const narrow = room / fontScale < 330;
  const save = async (next: Placed[]) => {
    if (!await change({ layouts: { ...settings.layouts, [area]: next } })) return;
    success();
    setArranging(false);
  };
  const place = (card: Placed) => {
    const widget = widgets[card.id] as Widget;
    const node = (
      <Grown value={{ whole: grown.includes(card.id), toggle: () => setGrown((now) => (now.includes(card.id) ? now.filter((g) => g !== card.id) : [...now, card.id])) }}>
        <CardTone value={card.tone}>{typeof widget.node === 'function' ? widget.node(card.chart ?? 'ring') : widget.node}</CardTone>
      </Grown>
    );
    return <View key={card.id}>{card.folded || (quiet && card.id !== quiet) ? <Folded widget={widget} card={card}>{node}</Folded> : node}</View>;
  };
  return {
    arrange: <ThreeLines onPress={() => { tick(); setArranging(true); }} />,
    page: (
      <>
        {draw ? draw(shown) : rows(shown, (c) => narrow || grown.includes(c.id) || Boolean(c.wide) || Boolean((widgets[c.id] as Widget).full)).map((row) => ('wide' in row ? place(row.wide) : (
          <View key={row.left[0].id} style={{ flexDirection: 'row', gap }}>
            <View style={{ flex: 1, gap }}>{row.left.map(place)}</View>
            <View style={{ flex: 1, gap }}>{row.right.map(place)}</View>
          </View>
        )))}
        {shown.length ? null : <Card><T>Nothing here yet. Tap the three lines at the top to choose your cards.</T></Card>}
        {arranging ? <Arranger page={area} widgets={widgets} start={cards} narrow={narrow} onSave={save} onClose={() => setArranging(false)} /> : null}
      </>
    ),
  };
}

/** At the top of every page: everything someone can make their own. It will belong to Premium. */
export function ThreeLines({ onPress }: { onPress: () => void }) {
  const accent = useAccent();
  const { header } = useLook();
  return (
    <Press accessibilityRole="button" accessibilityLabel="Personalise this page" accessibilityHint="Premium" hitSlop={6} onPress={onPress} style={styles.arrange}>
      <Icon name="sliders" size={20} color={header === 'light' ? accent.strong : '#FFFFFF'} />
      <View style={{ position: 'absolute', right: 1, top: 6 }}><Lock size={9.5} color={header === 'light' ? accent.strong : '#FFFFFF'} /></View>
    </Press>
  );
}

/** Only the title of a card, until someone wants to see the rest. */
function Folded({ widget, card, children }: { widget: Widget; card: Placed; children: ReactNode }) {
  const { corner, pad } = useLook();
  const [open, setOpen] = useState(false);
  const colour = useTint()(cardTones[card.id], card.tone, cardSpaces[card.id] ?? card.id);
  return (
    <View style={{ gap: 4 }}>
      <Press accessibilityRole="button" accessibilityLabel={`${open ? 'Fold up' : 'Unfold'} ${widget.title}`} accessibilityState={{ expanded: open }} onPress={() => { tick(); setOpen(!open); }}
        style={[styles.folded, rounded(corner), { paddingHorizontal: pad }, colour.glaze]}>
        <Icon name={widget.icon} size={17} color={colour.strong} />
        <T kind="label" size={14} color={colour.strong} numberOfLines={2} style={{ flex: 1 }}>{widget.title}</T>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={17} color={colour.strong} />
      </Press>
      {open ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  arrange: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: space.xs },
  folded: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingVertical: 6 },
});
