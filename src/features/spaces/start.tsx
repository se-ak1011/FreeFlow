import { use, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { rows } from '@/components/arrange';
import { Halo, useHalo, Marker, UrgencyDot } from '@/components/badge';
import { Lock, premiumSpaces } from '@/components/premium';
import { Depth, usePin } from '@/components/pinned';
import { useLayout, type Widget } from '@/components/layout';
import { useColors, useTint } from '@/components/look';
import { Press } from '@/components/motion';
import { cardTones } from '@/components/templates';
import { AccentProvider, Bare, Icon, Seen, T, useLook } from '@/components/ui';
import { SmallCalendar } from '@/features/calendar/small';
import { ClockCard, useClockSummary } from '@/features/clock/card';
import { LiveClock } from '@/features/clock/live';
import { PileCard } from '@/features/dashboard/pile-card';
import { useMyTabs } from '@/features/kids/use-tabs';
import { MoneySoon } from '@/features/money/current';
import { useDots } from '@/features/news/api';
import { NotesCard } from '@/features/notes/notes-card';
import { tick } from '@/lib/haptics';
import type { Placed } from '@/lib/types';
import { space, type Accent } from '@/theme';
import { useOnePicture } from '@/features/home/dock';
import { Comb, type CombCell } from './comb-view';
import type { Aim } from '@/features/add/sort';
import { Orbit } from './orbit-view';
import { Over } from './panel';
import { useSummaries, type SpaceId, type Summary } from './summaries';
import { OpenPage, unfolded } from './unfolded';

/** What someone most likely adds from there. */
const aims: Record<string, Aim> = { household: { kind: 'todo' }, us: { kind: 'event' }, kids: { kind: 'job' }, calendar: { kind: 'event' }, money: { kind: 'money' }, clock: { kind: 'timer' }, notes: { kind: 'note' }, business: { kind: 'work' }, tax: { kind: 'entry' } };

/** One honeycomb, lines or sticky notes. */
type Way = 'picture' | 'lines' | 'notes';

/** Home as a menu: every space on one line or note that unfolds where it is. Together they fill the screen. */
export function useStart(way: Way, /** How tall what comes before it on the page is. */ above: number) {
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
  return useLayout('start', widgets, undefined, (cards) => <Board key={cards.map((c) => c.id + Boolean(c.folded)).join()} cards={cards} widgets={widgets} way={way} above={above} />);
}

function Board({ cards, widgets, way, above }: { above: number; cards: Placed[]; widgets: Record<string, Widget>; way: Way }) {
  const notes = way === 'notes';
  const one = useOnePicture();
  const { gap } = useLook();
  const paint = usePaint();
  const { mode, accents } = useLook();
  const over = use(Over);
  const { width, fontScale } = useWindowDimensions();
  const summaries: Record<string, Summary | undefined> = { ...useSummaries(), clock: useClockSummary() };
  // Stays there once it has been open, so that closing it doesn't lose half a sentence.
  const [used, setUsed] = useState<string[]>([]);
  const dots = useDots();
  const stays = (id: string) => !cards.find((c) => c.id === id)?.folded;
  const [open, setOpen] = useState(cards.filter((c) => !c.folded).map((c) => c.id));
  // One at a time, so that the page stays calm. What someone chose to have open stays open.
  const toggle = (id: string) => { tick(); setOpen((now) => (now.includes(id) ? now.filter((o) => o !== id) : [...now.filter(stays), id])); };
  const [setting, setSetting] = useState(false);
  const face = (id: string, half?: boolean) => (id === 'calendar' ? <SmallCalendar /> : id === 'money' ? <MoneySoon wide={!half} /> : id === 'clock' ? <LiveClock size={half ? 116 : 124} wide={!half} setting={setting} onSetting={setSetting} /> : undefined);
  const card = (c: Placed, half?: boolean) => {
    const widget = widgets[c.id];
    if (c.id === 'piles' && !c.folded) return <Animated.View key={c.id} layout={slide}>{(widget.node as (chart: string) => ReactNode)(c.chart ?? 'ring')}</Animated.View>;
    const props = { card: c, widget, summary: summaries[c.id], open: open.includes(c.id), onPress: () => { if (c.id === 'clock') setSetting(false); toggle(c.id); }, dot: dots[c.id as SpaceId], face: face(c.id, half), half };
    return notes && !props.open && !props.face ? <Note key={c.id} {...props} /> : <Line key={c.id} {...props} />;
  };
  // The clock and the money share a row when they are next to each other and nothing on them needs the room.
  const small = (c?: Placed) => Boolean(c && (c.id === 'clock' || c.id === 'money') && !open.includes(c.id) && !(c.id === 'clock' && setting));
  const drawn: ReactNode[] = [];
  for (let i = 0; !notes && i < cards.length; i++) {
    if (width / fontScale >= 320 && small(cards[i]) && small(cards[i + 1])) drawn.push(<View key="pair" style={{ flexDirection: 'row', gap }}><View style={styles.column}>{card(cards[i], true)}</View><View style={styles.column}>{card(cards[++i], true)}</View></View>);
    else drawn.push(card(cards[i]));
  }
  if (way === 'picture') {
    const looks = (id: string): Summary | undefined => (id === 'clock' ? { ...summaries.clock!, short: summaries.clock!.lines.length ? 'Alarm set' : 'Timers' } : summaries[id]);
    const unfoldHere = (id: string) => { setUsed((now) => [...new Set([...now, id])]); if (id === 'clock') setSetting(false); toggle(id); };
    const show = (c: Placed) => { tick(); const tone = paint(c); over?.({ id: c.id, title: widgets[c.id].title, icon: widgets[c.id].icon, accent: { ...(c.id in accents ? accents[c.id as SpaceId] : accents.home), ...tone } as Accent, node: <Bare value>{widgets[c.id].node as ReactNode}</Bare>, aim: aims[c.id] ?? { kind: 'todo' } }); };
    const spaces = cards.filter((c) => c.id !== 'piles');
    const chart = cards.filter((c) => c.id === 'piles').map((c) => card(c));
    const cells = spaces.map((c): CombCell => {
          const props = { card: c, widget: widgets[c.id], summary: looks(c.id), open: open.includes(c.id), onPress: () => (one && over && !open.includes(c.id) ? show(c) : unfoldHere(c.id)), dot: dots[c.id as SpaceId] };
          return { ...props, id: c.id, title: widgets[c.id].title, icon: widgets[c.id].icon, label: said(props), fill: c.tone || !own.includes(c.id) ? paint(c).fill : mode === 'dark' ? '#3A3450' : '#5B5373', premium: premiumSpaces.includes(c.id) };
        });
    return (
      <View style={{ flexGrow: 1, gap }}>
        {one ? null : chart}
        {one ? <Orbit cells={cells} above={above} busy={open.some((o) => o !== 'piles')} /> : <Comb cells={cells} />}
        {one ? chart : null}
        {spaces.filter((c) => used.includes(c.id) || open.includes(c.id)).map((c) => (
          <View key={c.id} style={open.includes(c.id) ? null : { display: 'none' }}>
            <Line card={c} widget={widgets[c.id]} summary={summaries[c.id]} open={open.includes(c.id)} seek={used.includes(c.id)} onPress={() => toggle(c.id)} dot={dots[c.id as SpaceId]} />
          </View>
        ))}
      </View>
    );
  }
  if (!notes) return <View style={{ flexGrow: 1, gap }}>{drawn}</View>;
  return (
    <View style={{ flexGrow: 1, gap: gap + 4 }}>
      {rows(cards, (c) => open.includes(c.id) || faces.includes(c.id) || width / fontScale < 300).map((row) => ('wide' in row ? card(row.wide) : (
        <View key={row.left[0].id} style={{ flexGrow: 1, flexDirection: 'row', gap: gap + 4 }}>
          <View style={[styles.column, { gap: gap + 4 }]}>{row.left.map((c) => card(c))}</View>
          {row.right.length ? <View style={[styles.column, { gap: gap + 4 }]}>{row.right.map((c) => card(c))}</View> : null}
        </View>
      )))}
    </View>
  );
}

const slide = LinearTransition.duration(260);
/** These show what they are about on Home itself, also while they are folded up. */
/** These belong to no space, so they have no colour of one either. */
const own = ['clock', 'notes'];
const faces = ['calendar', 'clock', 'money'];
interface Props { face?: ReactNode; /** Shares its row with another one. */ half?: boolean; /** The page goes there when it unfolds. */ seek?: boolean; card: Placed; widget: Widget; summary?: Summary; open: boolean; onPress: () => void; dot?: ReturnType<typeof useDots>[SpaceId] }

/** The colour someone chose for a card, else that of its space. */
function usePaint() {
  const tint = useTint();
  return (card: Placed) => tint(cardTones[card.id] ?? 'violet', card.tone, card.id);
}
const useTone = (card: Placed) => usePaint()(card);
const said = ({ widget, summary, open, dot }: Props) => `${open ? 'Fold up' : 'Unfold'} ${widget.title}${summary ? `: ${summary.detail}` : ''}${dot ? `, ${dot.count} ${dot.level === 'red' ? 'urgent' : 'for you'}` : ''}`;

/** A space on one line, which grows as tall as the screen has room for. */
function Line(props: Props) {
  const { card, widget, summary, open, onPress, dot, face, half, seek } = props;
  const colors = useColors();
  const { accents, cards, corner, pad } = useLook();
  const tone = useTone(card);
  const halo = useHalo();
  const accent = { ...(card.id in accents ? accents[card.id as SpaceId] : accents.home), ...tone } as Accent;
  const [used, setUsed] = useState(open);
  const box = usePin(open, { title: widget.title, icon: widget.icon, color: tone.strong, glaze: tone.glaze, fold: onPress, seek });
  const content = typeof widget.node === 'function' ? <Bare value>{widget.node(card.chart ?? 'ring')}</Bare> : widget.node;
  return (
    <Animated.View ref={box} layout={slide} style={[styles.line, !open && !face && styles.grow, half && styles.grow, { borderRadius: corner }, cards === 'colour' ? tone.glaze : { backgroundColor: colors.surface }, cards === 'outline' && { borderWidth: 2, borderColor: tone.soft }, dot?.level === 'red' && halo]}>
      <Press accessibilityRole="button" accessibilityLabel={said(props)} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => { setUsed(true); onPress(); }}
        style={[styles.head, !open && !face && styles.grow, face ? styles.low : null, half && { gap: 8 }, { paddingHorizontal: pad + 4 }]}>
        <Icon name={widget.icon} size={half ? 18 : 22} color={tone.strong} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T kind="heading" size={19} color={tone.strong} accessibilityRole="none" numberOfLines={1} style={{ flexShrink: 1, paddingRight: 5 }}>{widget.title}</T>{premiumSpaces.includes(card.id) ? <Lock color={tone.strong} /> : null}</View>
          {summary && !half && !(face && !open && card.id !== 'calendar') ? <T kind="small" size={13.5} numberOfLines={2}>{summary.detail}</T> : null}
        </View>
        <Marker dot={dot} style={{ position: 'relative' }} />
        {face ? null : summary?.mini}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={19} color={tone.strong} />
      </Press>
      {face && !open ? <View style={[styles.face, { paddingHorizontal: pad + 4, paddingBottom: pad }]}><AccentProvider value={accent}>{face}</AccentProvider></View> : null}
      {used ? (
        <View style={[{ paddingHorizontal: pad + 4, paddingBottom: pad }, !open && { display: 'none' }]}>
          <AccentProvider value={accent}><Seen value={open}><Depth value={1}>{content}</Depth></Seen></AccentProvider>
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
  const halo = useHalo();
  const [paper, ink] = mode === 'dark' ? [tone.strong, '#1A1129'] : [tone.soft, colors.ink];
  const tilt = tilts[[...card.id].reduce((n, l) => n + l.charCodeAt(0), 0) % tilts.length];
  return (
    <Animated.View layout={slide} entering={FadeIn.duration(200)} style={[styles.grow, { transform: [{ rotate: `${tilt}deg` }] }]}>
      <Press accessibilityRole="button" accessibilityLabel={said({ ...props, open: false })} accessibilityState={{ expanded: false }} aria-expanded={false} onPress={onPress} style={[styles.note, { backgroundColor: paper }, dot?.level === 'red' && halo]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T kind="heading" size={20} color={ink} accessibilityRole="none" numberOfLines={1} style={{ flex: 1 }}>{widget.title}</T>
          {premiumSpaces.includes(card.id) ? <Lock color={ink} /> : null}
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
  low: { minHeight: 48 },
  face: { flexGrow: 1, justifyContent: 'center' },
  note: { flexGrow: 1, minHeight: 116, padding: space.m, gap: 4, borderRadius: 5, borderBottomRightRadius: 24, boxShadow: '0 5px 14px rgba(0, 0, 0, 0.35)' },
});
