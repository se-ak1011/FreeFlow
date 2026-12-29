import { router } from 'expo-router';
import { use, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { Halo, useHalo, Marker } from '@/components/badge';
import { Lock, premiumSpaces } from '@/components/premium';
import { Depth, usePin } from '@/components/pinned';
import { useLayout, type Widget } from '@/components/layout';
import { useColors, useTint } from '@/components/look';
import { Press } from '@/components/motion';
import { cardTones } from '@/components/templates';
import { AccentProvider, Bare, Icon, Seen, T, useLook } from '@/components/ui';
import { useClockSummary } from '@/features/clock/card';
import { PileCard } from '@/features/dashboard/pile-card';
import { useMyTabs } from '@/features/kids/use-tabs';
import { useDots } from '@/features/news/api';
import { NotesCard } from '@/features/notes/notes-card';
import type { Aim } from '@/features/add/sort';
import { tick } from '@/lib/haptics';
import type { Placed } from '@/lib/types';
import { space, type Accent } from '@/theme';
import { HomeView, type Cell } from './home-view';
import { Over } from './panel';
import { ClockPopup } from './popups';
import { useSummaries, type SpaceId, type Summary } from './summaries';
import { OpenPage, unfolded } from './unfolded';

/** What someone most likely adds from there. */
const aims: Record<string, Aim> = { household: { kind: 'todo', only: ['todo', 'buy'] }, us: { kind: 'event' }, kids: { kind: 'job' }, money: { kind: 'money' }, notes: { kind: 'note' }, business: { kind: 'work' }, tax: { kind: 'entry' } };

/** Home with the day and every space, which someone can put in another order. */
export function useStart(/** How tall what comes before the picture and `after` are. */ above: number, after: ReactNode) {
  const widgets: Record<string, Widget> = {
    piles: { title: 'My chart', icon: 'pie-chart', full: true, node: (chart) => <PileCard chart={chart} /> },
    clock: { title: 'Clock', icon: 'clock', full: true, colour: true, node: <ClockPopup /> },
    notes: { title: 'Quick notes', icon: 'edit-3', full: true, colour: true, node: <Bare value><NotesCard /></Bare> },
  };
  for (const { area, title, icon } of useMyTabs()) {
    if (area === 'home') continue;
    const Inside = unfolded[area];
    widgets[area] = { title, icon, full: true, colour: true, node: <><Inside />{area === 'calendar' || area === 'household' ? null : <OpenPage area={area} title={title} />}</> };
  }
  // Starts again when someone arranged the page.
  return useLayout('start', widgets, undefined, (cards) => <Board key={cards.map((c) => c.id).join()} cards={cards} widgets={widgets} above={above} after={after} />);
}

function Board({ cards, widgets, above, after }: { above: number; after: ReactNode; cards: Placed[]; widgets: Record<string, Widget> }) {
  const { gap, accents } = useLook();
  const paint = usePaint();
  const over = use(Over);
  const summaries: Record<string, Summary | undefined> = { ...useSummaries(), clock: useClockSummary() };
  const dots = useDots();
  // Stays there once it has been open, so that closing it doesn't lose half a sentence.
  const [used, setUsed] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (id: string) => { tick(); setUsed((now) => [...new Set([...now, id])]); setOpen((now) => (now === id ? null : id)); };
  const spaces = cards.filter((c) => c.id !== 'piles');
  const chart = cards.find((c) => c.id === 'piles');
  const accentOf = (c: Placed) => ({ ...(c.id in accents ? accents[c.id as SpaceId] : accents.home), ...paint(c) }) as Accent;
  const cells = spaces.map((c): Cell => {
    const { title, icon, node } = widgets[c.id];
    const [summary, dot, accent] = [summaries[c.id], dots[c.id as SpaceId], accentOf(c)];
    const show = () => { tick(); over?.({ id: c.id, title, icon, accent, node: <Bare value>{node as ReactNode}</Bare>, aim: aims[c.id] }); };
    return { id: c.id, title, icon, summary, dot, accent, open: open === c.id, label: said({ widget: widgets[c.id], summary, dot, open: open === c.id }), onPress: () => (over && open !== c.id ? show() : toggle(c.id)), premium: premiumSpaces.includes(c.id) };
  });
  const clock = {
    says: summaries.clock?.mini ? summaries.clock.short ?? '' : '',
    open: () => { tick(); if (over) over({ id: 'clock', title: 'Clock', icon: 'clock', accent: accents.home, node: widgets.clock.node as ReactNode }); else router.push('/clock'); },
  };
  return (
    <View style={{ flexGrow: 1, gap }}>
      <HomeView clock={clock} cells={cells} above={above} busy={open !== null} after={after} />
      {chart ? (widgets.piles.node as (chart: string) => ReactNode)(chart.chart ?? 'ring') : null}
      {spaces.filter((c) => used.includes(c.id)).map((c) => (
        <View key={c.id} style={open === c.id ? null : { display: 'none' }}>
          <Line card={c} accent={accentOf(c)} widget={widgets[c.id]} summary={summaries[c.id]} open={open === c.id} onPress={() => toggle(c.id)} dot={dots[c.id as SpaceId]} />
        </View>
      ))}
    </View>
  );
}

const slide = LinearTransition.duration(260);
interface Props { card: Placed; accent: Accent; widget: Widget; summary?: Summary; open: boolean; onPress: () => void; dot?: ReturnType<typeof useDots>[SpaceId] }

/** The colour someone chose for a card, else that of its space. */
function usePaint() {
  const tint = useTint();
  return (card: Placed) => tint(cardTones[card.id] ?? 'violet', card.tone, card.id);
}
const said = ({ widget, summary, open, dot }: Pick<Props, 'widget' | 'summary' | 'open' | 'dot'>) => `${open ? 'Fold up' : 'Unfold'} ${widget.title}${summary ? `: ${summary.detail}` : ''}${dot ? `, ${dot.count} ${dot.level === 'red' ? 'urgent' : 'for you'}` : ''}`;

/** A space unfolded under the picture, where there is no room to lay it over Home. */
function Line(props: Props) {
  const { card, accent, widget, summary, open, onPress, dot } = props;
  const colors = useColors();
  const { cards, corner, pad } = useLook();
  const halo = useHalo();
  const box = usePin(open, { title: widget.title, icon: widget.icon, color: accent.strong, glaze: accent.glaze, fold: onPress, seek: true });
  return (
    <Animated.View ref={box} layout={slide} style={[styles.line, { borderRadius: corner }, cards === 'colour' ? accent.glaze : { backgroundColor: colors.surface }, cards === 'outline' && { borderWidth: 2, borderColor: accent.soft }, dot?.level === 'red' && halo]}>
      <Press accessibilityRole="button" accessibilityLabel={said(props)} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={onPress} style={[styles.head, { paddingHorizontal: pad + 4 }]}>
        <Icon name={widget.icon} size={22} color={accent.strong} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T kind="heading" size={19} color={accent.strong} accessibilityRole="none" numberOfLines={1} style={{ flexShrink: 1, paddingRight: 5 }}>{widget.title}</T>{premiumSpaces.includes(card.id) ? <Lock color={accent.strong} /> : null}</View>
          {summary ? <T kind="small" size={13.5} numberOfLines={2}>{summary.detail}</T> : null}
        </View>
        <Marker dot={dot} style={{ position: 'relative' }} />
        <Icon name="chevron-up" size={19} color={accent.strong} />
      </Press>
      <View style={{ paddingHorizontal: pad + 4, paddingBottom: pad }}>
        <AccentProvider value={accent}><Seen value={open}><Depth value={1}>{widget.node as ReactNode}</Depth></Seen></AccentProvider>
      </View>
      {dot?.level === 'red' ? <Halo radius={corner} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: { overflow: 'hidden', minHeight: 64 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 64, paddingVertical: space.s },
});
