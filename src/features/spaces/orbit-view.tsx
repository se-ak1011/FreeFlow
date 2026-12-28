import { router } from 'expo-router';
import { use, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useWayIn } from '@/components/board';
import { Press } from '@/components/motion';
import { usePin } from '@/components/pinned';
import { usePremium } from '@/components/premium';
import type { Widget } from '@/components/layout';
import { Bare, Button, Card, Icon, Room, T, useAccent, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { nextLine } from '@/features/day/rings';
import { MiniWheel, RingClock, useAhead, type OnAdd } from '@/features/day/rings-view';
import type { Wheel } from '@/features/day/rings';
import { openAdd } from '@/features/add/open';
import type { Aim } from '@/features/add/sort';
import { Picker } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';
import { useBusinessCalendar } from '@/features/business/use-calendar';
import { Marker } from '@/components/badge';
import { toTime } from '@/features/day/plan';
import { useDay } from '@/features/day/use-day';
import { callFlow, useMorning } from '@/features/day/use-morning';
import { Octopus } from '@/features/flow/octopus';
import { openDocked, useReading } from '@/features/home/dock';
import { useSpot } from '@/features/tour/spots';
import { addDays, fromDay, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import type { Cell } from './comb';
import { One, type CombCell } from './comb-view';
import { Over } from './panel';
import { useSummaries } from './summaries';
import { useBusinessWidgets, useTaxWidgets } from './widgets';
import { orbit } from './orbit';

const line = 20;
/** Which wheel is the big one. It stays that way while the app is open. */
let last: Wheel = 'life';

/** Home in one picture: the rings of the day, and every space around them. The business has a wheel of its own, which waits among the cells until someone taps it. It is as large as the screen has room for, so nothing has to scroll. `above`: how tall what comes before it is. */
export function Orbit({ cells, above, busy }: { cells: CombCell[]; above: number; /** Something is unfolded under it, so the page scrolls. */ busy: boolean }) {
  const { tones, gap, page } = useLook();
  const accent = useAccent();
  const room = use(Room);
  const [width, setWidth] = useState(0);
  const { me, partner, couple, settings } = useCouple();
  const flow = !settings.style.flow?.off;
  const locked = usePremium().flow;
  const all = useDay(today());
  const hub = cells.find((c) => c.id === 'business');
  const { list, business } = useBusinessChoice();
  const [chosen, setWheel] = useState(last);
  const wheel: Wheel = hub && business ? chosen : 'life';
  const views = { life: useAhead(all, 'life'), work: useAhead(all, 'work') };
  const view = views[wheel];
  const turn = () => { tick(); last = wheel === 'life' ? 'work' : 'life'; setWheel(last); };
  const inWork = useWorkCells(list.length > 1, cells.some((c) => c.id === 'tax'));
  const { waiting } = useMorning();
  const { open: whole, go, all: day } = useWayIn('/day');
  const box = usePin(whole, { title: 'Today', icon: 'sun', color: accent.strong, glaze: accent.glaze, fold: go, seek: true });
  const spot = useSpot('today');
  const inside = !busy && !whole;
  useReading(!inside);
  const empty = !all.loads.some((l) => l.isPending) && !all.routine.length;
  const lines = [all.allDay.length ? `All day: ${all.allDay.map((e) => e.title).join(', ')}` : '', view.rest].filter(Boolean);
  const every: (CombCell & { spot?: 'flow' | 'sticky' })[] = [
    ...(wheel === 'work' ? inWork : cells.filter((c) => !hub || !business || (c.id !== 'business' && c.id !== 'tax'))),
    ...(wheel === 'life' && couple && partner ? [{ id: 'sticky', spot: 'sticky' as const, title: 'Sticky', label: inside ? `Sticky note for ${partner.display_name}` : 'Write a sticky note', fill: tones.plum.fill, icon: 'edit-3' as const, summary: { short: `For ${partner.display_name}` }, open: false, onPress: () => { tick(); openDocked('sticky'); } }] : []),
    ...(flow ? [{ id: 'flow', spot: 'flow' as const, title: 'Flow', label: inside ? 'Talk to Flow' : 'Ask Flow', fill: tones.indigo.fill, premium: locked, icon: 'message-circle' as const, draw: mascot, summary: { short: 'Ask' }, open: false, onPress: () => { tick(); openDocked('flow'); } }] : []),
  ];
  // The other wheel stands in the middle, below the clock.
  const count = every.length + (hub && business ? 1 : 0);
  const at = hub && business ? Math.floor(count / 2) + Math.floor(Math.ceil(count / 2) / 2) : -1;
  const onAdd: OnAdd = (ring, day, minute) => openAdd({ kind: ring === 'us' ? 'event' : ring === 'todo' ? 'work' : ring === 'plan' ? 'plan' : 'todo', day, minute, who: ring === 'me' ? me.id : null });
  const under = lines.length * line + (empty ? 52 : 0);
  const free = room - above - under - (under ? space.s : 0);
  const places = orbit(count, width, free);
  /** On a tall phone it is in the middle of what is left. */
  const spare = Math.max(0, Math.floor((free - places.height) / 2));
  const ready = width > 0 && room > 0;
  return (
    <View style={{ gap }}>
      <View style={{ gap: space.s, paddingTop: ready ? spare : 0 }}>
        {/* A little wider than other things on the page: the clock needs it. */}
        <View testID="comb" style={{ marginHorizontal: 5 - page, height: ready ? places.height : 480, alignItems: 'center' }} onLayout={(e) => setWidth(Math.min(560, Math.floor(e.nativeEvent.layout.width)))}>
          {ready ? (
            <View style={{ width, height: places.height }}>
              <View ref={spot} collapsable={false} testID="rings" style={{ position: 'absolute', left: places.clock.x, top: places.clock.y, width: places.size, height: places.size }}>
                <RingClock all={all} view={view} size={places.size} onAdd={onAdd} middle={waiting && all.routine.length ? { says: 'START DAY', label: 'Start my day', onPress: () => { tick(); callFlow(); } } : { says: !view.next ? 'TODAY' : view.next.away <= 60 ? view.when.toUpperCase() : `NEXT ${toTime(view.next.slot.from)}`, label: whole ? 'Fold up your day' : 'Unfold your day', onPress: go }} />
              </View>
              {every.map((c, i) => { const place = places.cells[at >= 0 && i >= at ? i + 1 : i]; return c.spot ? <Pointed key={c.id} cell={c} place={place} spot={c.spot} /> : <One key={c.id} small cell={c} place={place} />; })}
              {at >= 0 ? <Other place={places.cells[at]} title={wheel === 'life' ? hub!.title : 'Home'} onPress={turn} dot={wheel === 'life' ? hub!.dot : undefined}><MiniWheel view={views[wheel === 'life' ? 'work' : 'life']} minute={all.minute ?? 0} size={Math.min(places.cells[at].width - 2, 64)} /></Other> : null}
            </View>
          ) : null}
        </View>
        {lines.map((l) => <T key={l} kind="small" size={13} numberOfLines={1} style={styles.line}>{l}</T>)}
        {empty ? <Button small kind="soft" icon="repeat" label="Add your daily routine" onPress={() => router.push('/routine')} /> : null}
      </View>
      {whole ? (
        <View ref={box} collapsable={false}>
          <Card>
            <Press accessibilityRole="button" accessibilityLabel="Fold up today" aria-expanded onPress={go} style={styles.head}>
              <T kind="heading" size={19} accessibilityRole="none" style={{ flex: 1 }}>Today</T>
              <Icon name="chevron-up" size={19} color={accent.strong} />
            </Press>
            {day}
          </Card>
        </View>
      ) : null}
    </View>
  );
}

const mascot = (color: string, size: number) => <Octopus size={size} color={color} eyes="#150F2E" />;

/** The wheel that isn't the big one now. */
function Other({ place, title, dot, onPress, children }: { place: Cell; title: string; dot?: CombCell['dot']; onPress: () => void; children: ReactNode }) {
  const { colors } = useLook();
  return (
    <Press accessibilityRole="button" accessibilityLabel={`Turn to ${title}${dot ? `, ${dot.count} ${dot.level === 'red' ? 'urgent' : 'for you'}` : ''}`} onPress={onPress} hitSlop={2} style={{ position: 'absolute', left: place.x - 6, top: place.y, width: place.width + 12, height: place.height, alignItems: 'center', justifyContent: 'center' }}>
      {children}
      <T strong size={13} color={colors.ink} numberOfLines={1} allowFontScaling={false} style={{ lineHeight: 17 }}>{title}</T>
      <View pointerEvents="none" style={{ position: 'absolute', right: 6, top: 0 }}><Marker dot={dot} style={{ position: 'relative' }} /></View>
    </Press>
  );
}

const around = ['todos', 'calendar', 'income', 'plan', 'photos'] as const;
const taxes = ['tax', 'receipts'] as const;
type WorkId = (typeof around)[number] | (typeof taxes)[number];
const names: Record<WorkId, string> = { todos: 'To do', calendar: 'Calendar', income: 'Money in', plan: 'Plan', photos: 'Photos', tax: 'Tax pot', receipts: 'Receipts' };
const workAims: Record<WorkId, Aim> = { todos: { kind: 'work' }, calendar: { kind: 'plan' }, income: { kind: 'entry' }, plan: { kind: 'work' }, photos: { kind: 'work' }, tax: { kind: 'entry' }, receipts: { kind: 'entry' } };
const isTax = (id: WorkId) => (taxes as readonly string[]).includes(id);

/** What belongs to the business, for around its own wheel. */
function useWorkCells(several: boolean, tax: boolean): CombCell[] {
  const { accents } = useLook();
  const over = use(Over);
  const widgets: Record<string, Widget | false> = { ...useBusinessWidgets(), ...useTaxWidgets() };
  const { business } = useBusinessChoice();
  const summary = useSummaries();
  const todos = business?.business_tasks.filter((t) => !t.completed_at).length ?? 0;
  const week = useBusinessCalendar().between(today(), addDays(today(), 6)).filter((e) => e.source.kind === 'event').length;
  const says: Partial<Record<WorkId, string>> = { todos: todos ? `${todos} to do` : 'All done', calendar: week ? `${week} this week` : 'Free week', photos: business?.business_photos.length ? String(business.business_photos.length) : '', tax: summary.tax.short };
  return [...around, ...(tax ? taxes : [])].flatMap((id): CombCell[] => {
    const widget = widgets[id];
    const area = isTax(id) ? 'tax' : 'business';
    return !widget ? [] : [{
      id: `work-${id}`, title: names[id], icon: widget.icon, label: `Unfold ${names[id]}${says[id] ? `: ${says[id]}` : ''}`, fill: accents[area].fill, summary: { short: says[id] }, open: false,
      onPress: () => { tick(); over?.({ id: `work-${id}`, title: names[id], icon: widget.icon, accent: accents[area], aim: workAims[id], node: <Inside id={id} several={several} />, page: () => router.push(`/${area}`) }); },
    }];
  });
}
/** Always the business that is chosen now. */
function Inside({ id, several }: { id: WorkId; several: boolean }) {
  const widget = { ...useBusinessWidgets(), ...useTaxWidgets() }[id] as Widget | undefined;
  const { list, business, choose } = useBusinessChoice();
  return <View style={{ gap: space.m }}>{several ? <Bare value><Picker list={list} business={business} choose={choose} /></Bare> : null}<Bare value>{widget?.node as ReactNode}</Bare></View>;
}

/** One that the walk through the app points at. */
const Pointed = ({ spot, ...rest }: { cell: CombCell; place: Cell; spot: 'flow' | 'sticky' }) => <One small {...rest} spot={useSpot(spot)} />;

/** Under the greeting: what comes next, in full. On the clock there isn't always room for all of its name. */
export function NextUp({ color }: { color: string }) {
  const { next, when } = useAhead(useDay(today()));
  return <T kind="small" size={14.5} color={color} numberOfLines={1}>{next ? nextLine(when, next.slot.title) : fromDay(today()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</T>;
}

const styles = StyleSheet.create({
  line: { textAlign: 'center', height: line - 1, lineHeight: line - 1, marginTop: 0 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
});
