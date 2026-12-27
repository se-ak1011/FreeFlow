import { useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { rows } from '@/components/arrange';
import { Halo, haloGlow, Marker, UrgencyDot } from '@/components/badge';
import { Depth, usePin } from '@/components/pinned';
import { useLayout, type Widget } from '@/components/layout';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { cardTones } from '@/components/templates';
import { AccentProvider, Bare, Icon, Seen, T, useLook } from '@/components/ui';
import { ClockCard, useClockSummary } from '@/features/clock/card';
import { PileCard } from '@/features/dashboard/pile-card';
import { useMyTabs } from '@/features/kids/use-tabs';
import { useDots } from '@/features/news/api';
import { NotesCard } from '@/features/notes/notes-card';
import { tick } from '@/lib/haptics';
import type { Placed } from '@/lib/types';
import { space } from '@/theme';
import { useSummaries, type SpaceId, type Summary } from './summaries';
import { OpenPage, unfolded } from './unfolded';

/** Home as a menu: every space on one line or note that unfolds where it is. Together they fill the screen. */
export function useStart(notes: boolean) {
  const widgets: Record<string, Widget> = {
    piles: { title: 'My chart', icon: 'pie-chart', full: true, node: (chart) => <PileCard chart={chart} /> },
    clock: { title: 'Clock', icon: 'clock', full: true, colour: true, node: <Bare value><ClockCard /></Bare> },
    notes: { title: 'Quick notes', icon: 'edit-3', full: true, colour: true, node: <Bare value><NotesCard /></Bare> },
  };
  for (const { area, title, icon } of useMyTabs()) {
    if (area === 'home') continue;
    const Inside = unfolded[area];
    widgets[area] = { title, icon, full: true, colour: true, node: <><Inside />{area === 'calendar' ? null : <OpenPage area={area} title={title} />}</> };
  }
  // Starts again when someone arranged the page.
  return useLayout('start', widgets, undefined, (cards) => <Board key={cards.map((c) => c.id + Boolean(c.folded)).join()} cards={cards} widgets={widgets} notes={notes} />);
}

function Board({ cards, widgets, notes }: { cards: Placed[]; widgets: Record<string, Widget>; notes: boolean }) {
  const { gap } = useLook();
  const { width, fontScale } = useWindowDimensions();
  const summaries: Record<string, Summary | undefined> = { ...useSummaries(), clock: useClockSummary() };
  const dots = useDots();
  const stays = (id: string) => !cards.find((c) => c.id === id)?.folded;
  const [open, setOpen] = useState(cards.filter((c) => !c.folded).map((c) => c.id));
  // One at a time, so that the page stays calm. What someone chose to have open stays open.
  const toggle = (id: string) => { tick(); setOpen((now) => (now.includes(id) ? now.filter((o) => o !== id) : [...now.filter(stays), id])); };
  const card = (c: Placed) => {
    const widget = widgets[c.id];
    if (c.id === 'piles' && !c.folded) return <Animated.View key={c.id} layout={slide}>{(widget.node as (chart: string) => ReactNode)(c.chart ?? 'ring')}</Animated.View>;
    const props = { card: c, widget, summary: summaries[c.id], open: open.includes(c.id), onPress: () => toggle(c.id), dot: dots[c.id as SpaceId] };
    return notes && !props.open ? <Note key={c.id} {...props} /> : <Line key={c.id} {...props} />;
  };
  if (!notes) return <View style={{ flexGrow: 1, gap }}>{cards.map(card)}</View>;
  return (
    <View style={{ flexGrow: 1, gap: gap + 4 }}>
      {rows(cards, (c) => open.includes(c.id) || width / fontScale < 300).map((row) => ('wide' in row ? card(row.wide) : (
        <View key={row.left[0].id} style={{ flexGrow: 1, flexDirection: 'row', gap: gap + 4 }}>
          <View style={[styles.column, { gap: gap + 4 }]}>{row.left.map(card)}</View>
          {row.right.length ? <View style={[styles.column, { gap: gap + 4 }]}>{row.right.map(card)}</View> : null}
        </View>
      )))}
    </View>
  );
}

const slide = LinearTransition.duration(260);
interface Props { card: Placed; widget: Widget; summary?: Summary; open: boolean; onPress: () => void; dot?: ReturnType<typeof useDots>[SpaceId] }

const useTone = (card: Placed) => {
  const { tones } = useLook();
  return tones[card.tone ?? cardTones[card.id] ?? 'violet'] ?? tones.violet;
};
const said = ({ widget, summary, open, dot }: Props) => `${open ? 'Fold up' : 'Unfold'} ${widget.title}${summary ? `: ${summary.detail}` : ''}${dot ? `, ${dot.count} ${dot.level === 'red' ? 'urgent' : 'for you'}` : ''}`;

/** A space on one line, which grows as tall as the screen has room for. */
function Line(props: Props) {
  const { card, widget, summary, open, onPress, dot } = props;
  const colors = useColors();
  const { accents, cards, corner, pad } = useLook();
  const tone = useTone(card);
  const [used, setUsed] = useState(open);
  const box = usePin(open, { title: widget.title, icon: widget.icon, color: tone.strong, glaze: tone.glaze, fold: onPress });
  const content = typeof widget.node === 'function' ? <Bare value>{widget.node(card.chart ?? 'ring')}</Bare> : widget.node;
  return (
    <Animated.View ref={box} layout={slide} style={[styles.line, !open && styles.grow, { borderRadius: corner }, cards === 'colour' ? tone.glaze : { backgroundColor: colors.surface }, cards === 'outline' && { borderWidth: 2, borderColor: tone.soft }, dot?.level === 'red' && { boxShadow: haloGlow }]}>
      <Press accessibilityRole="button" accessibilityLabel={said(props)} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => { setUsed(true); onPress(); }}
        style={[styles.head, !open && styles.grow, { paddingHorizontal: pad + 4 }]}>
        <Icon name={widget.icon} size={22} color={tone.strong} />
        <View style={{ flex: 1 }}>
          <T kind="heading" size={19} color={tone.strong} accessibilityRole="none" numberOfLines={1}>{widget.title}</T>
          {summary ? <T kind="small" size={13.5} numberOfLines={2}>{summary.detail}</T> : null}
        </View>
        <Marker dot={dot} style={{ position: 'relative' }} />
        {summary?.mini}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={19} color={tone.strong} />
      </Press>
      {used ? (
        <View style={[{ paddingHorizontal: pad + 4, paddingBottom: pad }, !open && { display: 'none' }]}>
          <AccentProvider value={{ ...(card.id in accents ? accents[card.id as SpaceId] : accents.home), ...tone }}><Seen value={open}><Depth value={1}>{content}</Depth></Seen></AccentProvider>
        </View>
      ) : null}
      {dot?.level === 'red' ? <Halo radius={corner} /> : null}
    </Animated.View>
  );
}

const tilts = [-1.4, 1.1, 0.8, -1];
/** A space as a sticky note. */
function Note(props: Props) {
  const { card, widget, summary, onPress, dot } = props;
  const { mode, colors } = useLook();
  const tone = useTone(card);
  const [paper, ink] = mode === 'dark' ? [tone.strong, '#1A1129'] : [tone.soft, colors.ink];
  const tilt = tilts[[...card.id].reduce((n, l) => n + l.charCodeAt(0), 0) % tilts.length];
  return (
    <Animated.View layout={slide} entering={FadeIn.duration(200)} style={[styles.grow, { transform: [{ rotate: `${tilt}deg` }] }]}>
      <Press accessibilityRole="button" accessibilityLabel={said({ ...props, open: false })} accessibilityState={{ expanded: false }} aria-expanded={false} onPress={onPress} style={[styles.note, { backgroundColor: paper }, dot?.level === 'red' && { boxShadow: haloGlow }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T kind="heading" size={20} color={ink} accessibilityRole="none" numberOfLines={1} style={{ flex: 1 }}>{widget.title}</T>
          <Marker dot={dot} style={{ position: 'relative' }} />
        </View>
        {(summary?.lines.length ? summary.lines : summary ? [{ text: summary.detail }] : []).map((l, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
            {l.dot ? <View style={{ paddingTop: 5 }}><UrgencyDot value={l.dot} size={10} /></View> : null}
            <T kind="small" size={13.5} color={ink} numberOfLines={2} style={{ flex: 1 }}>{l.text}</T>
          </View>
        ))}
        {dot?.level === 'red' ? <Halo radius={5} /> : null}
      </Press>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1 },
  column: { flex: 1 },
  line: { overflow: 'hidden', minHeight: 64 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 64, paddingVertical: space.s },
  note: { flexGrow: 1, minHeight: 116, padding: space.m, gap: 4, borderRadius: 5, borderBottomRightRadius: 24, boxShadow: '0 5px 14px rgba(0, 0, 0, 0.35)' },
});
