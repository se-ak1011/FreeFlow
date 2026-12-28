import { router } from 'expo-router';
import { use, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useWayIn } from '@/components/board';
import { LookContext } from '@/components/look';
import { Press } from '@/components/motion';
import { usePin } from '@/components/pinned';
import { Lock, usePremium } from '@/components/premium';
import { Sheet } from '@/components/forms';
import { Button, Card, Icon, Room, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { Fits, fitsHeight, OneRing, useFits, useLooking } from '@/features/day/one-ring';
import { topOf } from '@/features/day/tops';
import { nextLine } from '@/features/day/rings';
import { RingChoice, RingClock, useAhead, type OnAdd } from '@/features/day/rings-view';
import { openAdd } from '@/features/add/open';
import { useDay } from '@/features/day/use-day';
import { callFlow, useMorning } from '@/features/day/use-morning';
import { Octopus } from '@/features/flow/octopus';
import { openDocked, useReading } from '@/features/home/dock';
import { useSpot } from '@/features/tour/spots';
import { fromDay, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { gemOf, space, type Area } from '@/theme';
import { One, type CombCell } from './comb-view';
import { orbit } from './orbit';

const line = 20;
const corner = 46;
/** These can have the ring for themselves for a moment. */
const canHold = ['household', 'us', 'me', 'business', 'kids', 'calendar'];

/** Home in one picture: the rings of the day in the middle, and every space around them in the order of a colour wheel. It is as large as the screen has room for, so nothing has to scroll. `above`: how tall what comes before it is. */
export function Orbit(props: { cells: CombCell[]; above: number; busy: boolean }) {
  const look = useLook();
  // Small words are clearer in printed letters. Whoever chose those has their own.
  const plain = useMemo(() => (look.lettering.style === 'hand' ? { ...look, lettering: look.workLettering } : look), [look]);
  return <LookContext value={plain}><Wheel {...props} /></LookContext>;
}

function Wheel({ cells, above, busy }: { cells: CombCell[]; above: number; /** Something is unfolded under it, so the page scrolls. */ busy: boolean }) {
  const { gap, page } = useLook();
  const accent = useAccent();
  const room = use(Room);
  const [width, setWidth] = useState(0);
  const [choosing, setChoosing] = useState(false);
  const { me, partner, couple, settings } = useCouple();
  const locked = usePremium().flow;
  const all = useDay(today());
  const view = useAhead(all);
  const single = topOf(settings.style.top) === 'ring';
  const looking = useLooking();
  const fits = useFits(all, view, width);
  const fitting = single && fits.list.length > 0;
  const { waiting } = useMorning();
  const { open: whole, go, all: day } = useWayIn('/day');
  const box = usePin(whole, { title: 'Today', icon: 'sun', color: accent.strong, glaze: accent.glaze, fold: go, seek: true });
  const spot = useSpot('today');
  const inside = !busy && !whole;
  useReading(!inside);
  const empty = !all.loads.some((l) => l.isPending) && !all.routine.length;
  const lines = [all.allDay.length ? `All day: ${all.allDay.map((e) => e.title).join(', ')}` : '', fitting ? '' : view.rest].filter(Boolean);
  const onAdd: OnAdd = (ring, day, minute) => openAdd({ kind: ring === 'us' ? 'event' : ring === 'business' ? 'work' : 'todo', day, minute, who: ring === 'me' ? me.id : null });
  const under = lines.length * line + (empty ? 52 : 0) + (fitting ? fitsHeight : 0);
  // With a lot above it the page scrolls, rather than that it gets too small to read.
  const free = Math.max(width * 1.1, room - above - under - (under ? space.s : 0));
  const places = orbit(cells.length, width, free);
  /** On a tall phone it is in the middle of what is left. */
  const spare = Math.max(0, Math.floor((free - places.height) / 2));
  const ready = width > 0 && room > 0;
  const edge = cells.map((c, i) => ({ at: places.angles[i], color: gemOf(c.fill, 'dark').rim }));
  const choice = single ? 'What’s on the ring' : 'Which rings you see';
  const dock = (what: 'flow' | 'sticky') => () => { tick(); openDocked(what); };
  return (
    <View style={{ gap }}>
      <View style={{ gap: space.s, paddingTop: ready ? spare : 0 }}>
        {/* A little wider than other things on the page: the wheel needs it. */}
        <View testID="comb" style={{ marginHorizontal: 5 - page, height: ready ? places.height : 480, alignItems: 'center' }} onLayout={(e) => setWidth(Math.min(560, Math.floor(e.nativeEvent.layout.width)))}>
          {ready ? (
            <View style={{ width, height: places.height }}>
              <View ref={spot} collapsable={false} testID="rings" style={{ position: 'absolute', left: places.clock.x, top: places.clock.y, width: places.size, height: places.size }}>
                {single ? <OneRing all={all} view={view} size={places.size} looking={looking} onAdd={onAdd} onOpen={go} edge={edge} morning={waiting && all.routine.length ? () => { tick(); callFlow(); } : undefined} /> : <RingClock all={all} view={view} size={places.size} onAdd={onAdd} edge={edge} middle={waiting && all.routine.length ? { says: 'START DAY', label: 'Start my day', onPress: () => { tick(); callFlow(); } } : { says: 'TODAY', label: whole ? 'Fold up your day' : 'Unfold your day', onPress: go }} />}
              </View>
              {cells.map((c, i) => <One key={c.id} small cell={single && canHold.includes(c.id) ? { ...c, onHold: () => looking.hold(c.id as Area) } : c} place={places.cells[i]} />)}
              {/* In the corners that the cells leave. */}
              <Corner label={choice} style={{ left: 2, top: 0 }} onPress={() => { tick(); setChoosing(true); }}><Icon name="sliders" size={19} color={accent.strong} /></Corner>
              {couple && partner ? <Corner spot="sticky" label={inside ? `Sticky note for ${partner.display_name}` : 'Write a sticky note'} style={{ left: 2, bottom: 0 }} onPress={dock('sticky')}><Icon name="edit-3" size={19} color={accent.strong} /></Corner> : null}
              {settings.style.flow?.off ? null : <Corner spot="flow" label={inside ? 'Talk to Flow' : 'Ask Flow'} style={{ right: 2, bottom: 0 }} onPress={dock('flow')} locked={locked}><Octopus size={29} color={accent.strong} eyes="#150F2E" /></Corner>}
            </View>
          ) : null}
        </View>
        {lines.map((l) => <T key={l} kind="small" size={13} numberOfLines={1} style={styles.line}>{l}</T>)}
        {fitting ? <Fits all={all} fits={fits} looking={looking} /> : null}
        {empty ? <Button small kind="soft" icon="repeat" label="Add your daily routine" onPress={() => router.push('/routine')} /> : null}
      </View>
      {choosing ? <Sheet title={choice} onClose={() => setChoosing(false)}><T>{single ? 'What you switch off stays in its space.' : 'Fewer rings are wider ones. What is on a ring that is away stays in its space.'}</T><RingChoice /></Sheet> : null}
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

/** A quiet round button. The walk through the app points at some of them. */
function Corner({ spot, label, style, locked, onPress, children }: { spot?: 'flow' | 'sticky'; label: string; style: ViewStyle; locked?: boolean; onPress: () => void; children: ReactNode }) {
  const { colors } = useLook();
  const button = <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.corner, { backgroundColor: colors.surface, borderColor: colors.line }]}>{children}</Press>;
  return (
    <View style={[{ position: 'absolute' }, style]}>
      {spot ? <Pointed spot={spot}>{button}</Pointed> : button}
      {locked ? <View pointerEvents="none" style={{ position: 'absolute', right: -1, top: -1 }}><Lock color={colors.muted} /></View> : null}
    </View>
  );
}
const Pointed = ({ spot, children }: { spot: 'flow' | 'sticky'; children: ReactNode }) => <View ref={useSpot(spot)} collapsable={false}>{children}</View>;

/** Under the greeting: what comes next, in full. On the clock there isn't always room for all of its name. */
export function NextUp({ color }: { color: string }) {
  const { next, when } = useAhead(useDay(today()));
  const inside = topOf(useSettings().settings.style.top) === 'ring';
  return <T kind="small" size={14.5} color={color} numberOfLines={1}>{next && !inside ? nextLine(when, next.slot.title) : fromDay(today()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</T>;
}

const styles = StyleSheet.create({
  corner: { width: corner, height: corner, borderRadius: corner / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  line: { textAlign: 'center', height: line - 1, lineHeight: line - 1, marginTop: 0 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
});
