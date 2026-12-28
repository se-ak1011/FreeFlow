import { router } from 'expo-router';
import { use, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useWayIn } from '@/components/board';
import { Press } from '@/components/motion';
import { usePin } from '@/components/pinned';
import { usePremium } from '@/components/premium';
import { Button, Card, Icon, Room, T, useAccent, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { nextLine } from '@/features/day/rings';
import { RingClock, useAhead } from '@/features/day/rings-view';
import { toTime } from '@/features/day/plan';
import { useDay } from '@/features/day/use-day';
import { callFlow, useMorning } from '@/features/day/use-morning';
import { Octopus } from '@/features/flow/octopus';
import { openDocked, useReading } from '@/features/home/dock';
import { useSpot } from '@/features/tour/spots';
import { fromDay, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import type { Cell } from './comb';
import { One, type CombCell } from './comb-view';
import { Ink, Sign } from './minis';
import { orbit } from './orbit';

const line = 20;

/** Home in one picture: the rings of the day, and every space around them. It is as large as the screen has room for, so nothing has to scroll. `above`: how tall what comes before it is. */
export function Orbit({ cells, above, busy }: { cells: CombCell[]; above: number; /** Something is unfolded under it, so the page scrolls. */ busy: boolean }) {
  const { tones, gap, page } = useLook();
  const accent = useAccent();
  const room = use(Room);
  const [width, setWidth] = useState(0);
  const { partner, couple, settings } = useCouple();
  const flow = !settings.style.flow?.off;
  const locked = usePremium().flow;
  const all = useDay(today());
  const view = useAhead(all);
  const { waiting } = useMorning();
  const { open: whole, go, all: day } = useWayIn('/day');
  const box = usePin(whole, { title: 'Today', icon: 'sun', color: accent.strong, glaze: accent.glaze, fold: go, seek: true });
  const spot = useSpot('today');
  const inside = !busy && !whole;
  useReading(!inside);
  const empty = !all.loads.some((l) => l.isPending) && !all.routine.length;
  const lines = [all.allDay.length ? `All day: ${all.allDay.map((e) => e.title).join(', ')}` : '', view.rest].filter(Boolean);
  const every: (CombCell & { spot?: 'flow' | 'sticky' })[] = [
    ...cells,
    ...(couple && partner ? [{ id: 'sticky', spot: 'sticky' as const, title: 'Sticky', label: inside ? `Sticky note for ${partner.display_name}` : 'Write a sticky note', fill: tones.plum.fill, summary: { detail: '', lines: [], mini: null, glance: { draw: <Sign name="edit-3" />, short: '' } }, open: false, onPress: () => { tick(); openDocked('sticky'); } }] : []),
    ...(flow ? [{ id: 'flow', spot: 'flow' as const, title: 'Flow', label: inside ? 'Talk to Flow' : 'Ask Flow', fill: tones.indigo.fill, premium: locked, summary: { detail: '', lines: [], mini: null, glance: { draw: <Mascot />, short: '' } }, open: false, onPress: () => { tick(); openDocked('flow'); } }] : []),
  ];
  const under = lines.length * line + (empty ? 52 : 0);
  const free = room - above - under - (under ? space.s : 0);
  const places = orbit(every.length, width, free);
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
                <RingClock all={all} view={view} size={places.size} middle={waiting && all.routine.length ? { says: 'START DAY', label: 'Start my day', onPress: () => { tick(); callFlow(); } } : { says: !view.next ? 'TODAY' : view.next.away <= 60 ? view.when.toUpperCase() : `NEXT ${toTime(view.next.slot.from)}`, label: whole ? 'Fold up your day' : 'Unfold your day', onPress: go }} />
              </View>
              {every.map((c, i) => (c.spot ? <Pointed key={c.id} cell={c} place={places.cells[i]} spot={c.spot} /> : <One key={c.id} small cell={c} place={places.cells[i]} />))}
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

const Mascot = () => <Octopus size={46} color={use(Ink)} eyes="#150F2E" />;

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
