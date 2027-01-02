import { router } from 'expo-router';
import { use, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Marker } from '@/components/badge';
import { LookContext } from '@/components/look';
import { Press } from '@/components/motion';
import { Lock } from '@/components/premium';
import { Shadow, stone } from '@/components/organic';
import { Button, Icon, Room, T, useAccent, useLook, type IconName } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { Caption, Fit, MomentButtons, Tick, useMoment, type Moment } from '@/features/day/now';
import { toTime } from '@/features/day/plan';
import { homeTop } from '@/features/day/home-top';
import { type Top } from '@/features/day/tops';
import { RingClock } from '@/features/day/rings-view';
import { arcSizes, Horizon, Strip } from '@/features/day/track';
import { openAdd } from '@/features/add/open';
import { RunningLine, runningLine, useRunning } from '@/features/busy/running';
import { useDay } from '@/features/day/use-day';
import { kindOf } from '@/features/day/view';
import { signOf } from '@/features/calendar/picture';
import { openDocked } from '@/features/home/dock';
import { useMoneyOpen, usePounds } from '@/features/locked/money';
import { useMoneyNow, useNextBills } from '@/features/money/current';
import type { Dot } from '@/features/news/api';
import { useSpot } from '@/features/tour/spots';
import { dayLabel, fromDay, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { glow, space, type Accent, type Area } from '@/theme';
import { ClockFace, MoneyRing, Sign } from './faces';
import { Ink, Sign as Drawing } from './minis';
import { comb, hexagon, orbit, rows, type Place } from './orbit';
import type { Summary } from './summaries';
import { useOpenToday } from './today';

export interface Cell { id: string; title: string; icon: IconName; label: string; accent: Accent; summary?: Summary; premium?: boolean; dot?: Dot; onPress: () => void }

const line = 19;
const round = 42;
/** These can have the day for themselves for a moment. */
const canHold = ['household', 'us', 'me', 'business', 'kids', 'calendar'];
/** These show what they are about themselves, and come after the people. */
const things = ['calendar', 'clock', 'money', 'tax', 'notes'];

/** A press on the clock on Home counts, holding it opens the timers and alarms, and it says when one is running. */
export interface OnClock { says: string; open: () => void }

/** Home in one picture: what matters now, the day around it and every space. It is made for the room there is, so on most phones nothing has to scroll. `above`: how tall what comes before it is. */
export function HomeView(props: { clock: OnClock; cells: Cell[]; above: number }) {
  const look = useLook();
  // Small words are clearer in printed letters. Whoever chose those has their own.
  const plain = useMemo(() => (look.lettering.style === 'hand' ? { ...look, lettering: look.workLettering } : look), [look]);
  return <LookContext value={plain}><Whole {...props} /></LookContext>;
}

interface Layout { clock: OnClock; of: Moment; cells: Cell[]; width: number; room: number; hold: (cell: Cell) => (() => void) | undefined; sticky: ReactNode; plus: ReactNode }

function Whole({ clock, cells, above }: { clock: OnClock; cells: Cell[]; above: number }) {
  const { gap } = useLook();
  const accent = useAccent();
  const room = use(Room);
  const [width, setWidth] = useState(0);
  const { partner, couple, settings } = useCouple();
  const all = useDay(today());
  const go = useOpenToday();
  const of = useMoment(all, go);
  const running = useRunning().count > 0;
  const empty = !all.loads.some((l) => l.isPending) && !all.routine.length;
  const allDay = all.allDay.length ? `All day: ${all.allDay.map((e) => e.title).join(', ')}` : '';
  const Way = ways[homeTop(settings.style)];
  const props: Layout = {
    clock, of, cells, width, room: room - above - (allDay ? line + space.s : 0) - (empty ? 52 : 0) - (running ? runningLine + space.s : 0),
    hold: (cell) => (canHold.includes(cell.id) ? () => of.hold(cell.id as Area) : undefined),
    sticky: couple && partner ? <Round spot="sticky" label={`Sticky note for ${partner.display_name}`} onPress={() => { tick(); openDocked('sticky'); }}><Icon name="edit-3" size={18} color={accent.strong} /></Round> : null,
    plus: <Round spot="note" full label="Quick note" onPress={() => { tick(); openAdd({ kind: 'note' }); }}><Icon name="plus" size={24} color={accent.on} /></Round>,
  };
  return (
    <View style={{ gap }}>
      <View testID="picture" style={{ gap: space.s, minHeight: 440, alignSelf: 'center', width: '100%', maxWidth: 560 }} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
        <RunningLine />
        {width > 0 && room > 0 ? <Way {...props} /> : null}
        {/* The two corners below the rings are taken. */}
        {allDay ? <T kind="small" size={13} numberOfLines={1} style={{ height: line, lineHeight: line, ...(Way === ways.rings ? { textAlign: 'center', paddingHorizontal: 56 } : null) }}>{allDay}</T> : null}
        {empty ? <Button small kind="soft" icon="repeat" label="Add your daily routine" onPress={() => router.push('/routine')} /> : null}
      </View>
      {of.sheets}
    </View>
  );
}

/** Half a ring with what matters now in it, what comes next by name, and the spaces. */
function HorizonHome({ of, cells, width, room, hold, sticky, plus }: Layout) {
  const { accents, colors } = useLook();
  const gap = 8;
  const rows = rowsOf(cells);
  const arc = arcSizes(width).height;
  const lines = 39;
  const least = 72;
  const left = room - arc - 2 * space.m - rows.length * (least + gap) + gap;
  const count = Math.max(2, Math.min(5, Math.floor(left / lines)));
  const parts = of.parts.filter((p) => p !== of.about && !(p.dim && !of.pick));
  // First what is at a time today, then what isn't, which always gets a line or two, and then tomorrow.
  const today_ = parts.filter((p) => !p.dot.day);
  const next = [...today_.slice(0, Math.max(1, count - Math.min(2, of.mine.length))), ...of.mine, ...parts.filter((p) => p.dot.day)].slice(0, count);
  const tall = Math.max(least, Math.min(96, least + (left - count * lines) / rows.length));
  const spare = Math.max(0, room - arc - 2 * space.m - rows.length * (tall + gap) + gap - count * lines);
  return (
    <View style={{ gap: space.m, paddingTop: Math.floor(spare * 0.4) }}>
      <Spot name="today">
        <Horizon of={of} width={width} />
        <View style={{ position: 'absolute', left: 0, top: 0 }}>{sticky}</View>
        <View style={{ position: 'absolute', right: 0, top: 0 }}>{plus}</View>
      </Spot>
      <View testID="next" style={{ minHeight: count * lines, marginBottom: Math.floor(spare * 0.3) }}>
        {next.map((p, i) => (!('dot' in p) ? (
          <View key={p.id} style={[styles.next, { height: lines, borderColor: colors.line, borderTopWidth: i ? 1 : 0 }]}>
            <Press accessibilityRole="button" accessibilityLabel={`Open ${p.title}`} onPress={() => of.openLoose(p)} style={styles.word}>
              <T size={13} color={colors.muted} allowFontScaling={false} style={{ width: 42 }}>Today</T>
              <View style={[styles.mark, { borderColor: accents[p.kind === 'todo' ? 'business' : p.own ? 'me' : 'household'].rim }]} />
              <Icon name={signOf({ title: p.title, source: { kind: kindOf[p.kind] } as never })} size={15} color={accents[p.kind === 'todo' ? 'business' : p.own ? 'me' : 'household'].strong} />
              <T size={14.5} numberOfLines={1} style={{ flex: 1 }}>{p.title}</T>
            </Press>
            <Tick label={p.title} color={accents.home.rim} onPress={() => of.done({ ...p, done: false })} />
          </View>
        ) : (
          <View key={p.key} style={[styles.next, { height: lines, borderColor: colors.line, borderTopWidth: i ? 1 : 0 }]}>
            <Press accessibilityRole="button" accessibilityLabel={`Open ${p.dot.slot.title}`} onPress={() => of.open(p.dot)} style={styles.word}>
              <T size={13} color={colors.muted} allowFontScaling={false} style={{ width: 42 }}>{toTime(p.dot.slot.from)}</T>
              <View style={[styles.mark, { borderColor: accents[p.area].rim, backgroundColor: accents[p.area].rim }]} />
              <Icon name={signOf({ title: p.dot.slot.title, source: { kind: kindOf[p.dot.slot.kind] } as never })} size={15} color={accents[p.area].strong} />
              <T size={14.5} numberOfLines={1} style={{ flex: 1 }}>{p.dot.slot.title}</T>
            </Press>
            {of.canTick(p.dot) ? <Tick label={p.dot.slot.title} color={accents.home.rim} onPress={() => of.done(p.dot.slot)} /> : null}
          </View>
        )))}
        {next.length ? null : <T kind="small" style={{ paddingVertical: space.s, textAlign: 'center' }}>{of.free.says}. Enjoy it, or tap the arc to add something.</T>}
      </View>
      <View style={{ gap }}>
        {rows.map((row) => <View key={row[0].id} style={{ flexDirection: 'row', gap }}>{row.map((c) => <Small key={c.id} cell={c} height={tall} onHold={hold(c)} />)}</View>)}
      </View>
    </View>
  );
}

/** At most five next to each other: the people, and then the things. */
function rowsOf(cells: Cell[]): Cell[][] {
  const groups = [cells.filter((c) => !things.includes(c.id)), cells.filter((c) => things.includes(c.id))].filter((g) => g.length);
  // Little enough for one row is one row.
  if (cells.length <= 5) return [cells];
  return groups.flatMap((g) => (g.length > 5 ? [g.slice(0, Math.ceil(g.length / 2)), g.slice(Math.ceil(g.length / 2))] : [g]));
}

function Small({ cell, height, onHold }: { cell: Cell; height: number; onHold?: () => void }) {
  const { colors } = useLook();
  const [width, setWidth] = useState(70);
  const says = cell.summary?.short ?? '';
  const fits = (text: string, most: number, each: number) => Math.min(most, (width - 8) / (text.length * each));
  return (
    <Tile cell={cell} onHold={onHold} style={{ flex: 1, height, alignItems: 'center', justifyContent: 'center', gap: 1 }} onWidth={setWidth}>
      <View style={{ height: 24, marginBottom: 3, justifyContent: 'center' }}><Sign id={cell.id} icon={cell.icon} accent={cell.accent} ink={colors.ink} size={21} /></View>
      <T strong size={fits(cell.title, 12.5, 0.58)} numberOfLines={1} allowFontScaling={false}>{cell.title}</T>
      <T size={Math.max(9.5, fits(says, 11, 0.53))} color={colors.muted} numberOfLines={1} allowFontScaling={false} style={{ paddingHorizontal: 3 }}>{says}</T>
    </Tile>
  );
}

/** Everything on tiles, the most important the largest. */
function TilesHome({ of, cells, room, hold, sticky, plus }: Layout) {
  const { colors } = useLook();
  const gap = 9;
  const [calendar, money, clock] = ['calendar', 'money', 'clock'].map((id) => cells.find((c) => c.id === id));
  const others = cells.filter((c) => c !== calendar && c !== money && c !== clock);
  const each = others.length === 4 ? 2 : others.length === 5 ? 2 : 3;
  const rows = others.length ? [others.slice(0, each), others.slice(each, each + 3), others.slice(each + 3, each + 6)].filter((r) => r.length) : [];
  const big = [calendar, money].filter((c): c is Cell => Boolean(c));
  // What there is, shared by how much each has to say.
  const parts = 1.45 + (big.length ? 1.55 : 0) + rows.length * 0.85 + 0.95;
  const free = room - (rows.length + 1 + (big.length ? 1 : 0)) * gap;
  const unit = Math.max(82, Math.min(118, free / parts));
  const bill = useNextBills()[0];
  const { current } = useMoneyNow();
  const [can, pounds] = [useMoneyOpen(), usePounds()];
  const amount = current === null || !can ? '£' : pounds(Math.round(current));
  const ring = Math.min(98, unit * 1.05);
  const fit = of.fits.slice(0, 1);
  return (
    <View style={{ gap }}>
      <Spot name="today">
        <View style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.line, padding: 14, paddingBottom: 6, minHeight: unit * 1.45, justifyContent: 'space-between' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <Press accessibilityRole="button" accessibilityLabel={of.label} onPress={of.press} style={{ flex: 1 }}>
              <Caption of={of} />
              <T strong size={of.title.length > 16 ? 19 : 23} numberOfLines={2} allowFontScaling={false} style={{ lineHeight: of.title.length > 16 ? 23 : 28 }}>{of.title}</T>
              {of.says ? <T size={13} color={colors.muted} numberOfLines={1}>{of.says}</T> : null}
            </Press>
            <MomentButtons of={of} most={1} />
          </View>
          <Strip of={of} height={16} />
        </View>
      </Spot>
      {big.length ? (
        <View style={{ flexDirection: 'row', gap }}>
          {calendar ? (
            <Tile cell={calendar} onHold={hold(calendar)} style={{ flex: 1, minHeight: unit * 1.55, padding: 14 }}>
              <T strong size={11} color={calendar.accent.strong} allowFontScaling={false} style={{ letterSpacing: 1, textTransform: 'uppercase' }}>{fromDay(today()).toLocaleDateString('en-GB', { weekday: 'long' })}</T>
              <T size={38} allowFontScaling={false} style={{ lineHeight: 45 }}>{fromDay(today()).getDate()}</T>
              <View style={{ marginTop: 'auto', gap: 2 }}>{(calendar.summary?.lines.length ? calendar.summary.lines : [{ text: 'Nothing this week' }]).slice(0, 2).map((l, i) => <T key={i} size={12.5} color={i ? colors.muted : colors.ink} numberOfLines={1}>{l.text}</T>)}</View>
            </Tile>
          ) : null}
          {money ? (
            <Tile cell={money} style={{ flex: 1, minHeight: unit * 1.55, padding: 10, alignItems: 'center', justifyContent: 'space-evenly' }}>
              <View style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}>
                <MoneyRing size={ring} width={8} accent={money.accent} />
                <T strong size={Math.min(17, (ring - 26) / (amount.length * 0.58))} numberOfLines={1} allowFontScaling={false}>{amount}</T>
                <T size={11} color={colors.muted} allowFontScaling={false}>{can ? 'now' : 'locked'}</T>
              </View>
              <T size={12} color={colors.muted} numberOfLines={1}>{bill ? `${bill.item.title}, ${dayLabel(bill.day).replace(/^To/, 'to')}` : 'No bills soon'}</T>
            </Tile>
          ) : null}
        </View>
      ) : null}
      {rows.map((row) => (
        <View key={row[0].id} style={{ flexDirection: 'row', gap }}>
          {row.map((c) => (
            <Tile key={c.id} cell={c} onHold={hold(c)} style={{ flex: 1, minHeight: unit * 0.85, paddingHorizontal: 12, paddingVertical: 9, justifyContent: 'space-between' }}>
              <Sign id={c.id} icon={c.icon} accent={c.accent} ink={colors.ink} size={19} />
              <View><T strong size={14} numberOfLines={1} allowFontScaling={false}>{c.title}</T><T size={12} color={colors.muted} numberOfLines={1} allowFontScaling={false}>{c.summary?.short ?? ''}</T></View>
            </Tile>
          ))}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap }}>
        <View testID="fits" style={[styles.tile, { flex: 1, minHeight: unit * 0.95, backgroundColor: colors.surface, borderColor: colors.line, paddingHorizontal: 14, justifyContent: 'center' }]}>
          <T size={12.5} color={colors.muted} numberOfLines={1}>{fit.length ? `${of.free.says}. If you like:` : `${of.free.says}.`}</T>
          {fit.map((item) => <Fit key={item.id} item={item} onDone={() => of.done({ ...item, done: false })} onOpen={() => of.openLoose(item)} />)}
        </View>
        {clock ? <Tile cell={clock} style={{ width: unit * 0.95, minHeight: unit * 0.95, alignItems: 'center', justifyContent: 'center' }}><ClockFace size={unit * 0.66} color={clock.accent.strong} ink={colors.ink} /></Tile> : null}
        {sticky || plus ? <View style={{ justifyContent: 'space-evenly' }}>{sticky}{plus}</View> : null}
      </View>
    </View>
  );
}

/** One thing, in letters that can be read from across the room. */
function NowHome({ of, cells, width, room, hold, sticky, plus }: Layout) {
  const { colors } = useLook();
  const rows = Math.ceil(cells.length / 2);
  const small = room < 540;
  const wide = width - round - space.s;
  const words = of.title.split(' ');
  const size = Math.min(small ? 38 : 52, wide / (Math.max(...words.map((w) => w.length)) * 0.57), of.title.length > 24 ? 34 : 60);
  const top = 16 + size * 1.12 * (of.title.length * size * 0.54 > wide ? 2 : 1) + 24 + 54;
  const strip = 26 + 12 + 17;
  const left = room - top - strip - space.l * 2;
  const each = Math.max(42, Math.min(66, left / rows));
  const spare = Math.max(0, left - each * rows);
  return (
    <View style={{ gap: space.l, paddingTop: Math.floor(spare * 0.35) }}>
      <Spot name="today">
        <View style={{ flexDirection: 'row', gap: space.s, marginBottom: Math.floor(spare * 0.3) + space.l }}>
          <View style={{ flex: 1 }}>
            <Press accessibilityRole="button" accessibilityLabel={of.label} onPress={of.press}>
              <Caption of={of} size={12.5} />
              <T strong size={size} color={colors.ink} numberOfLines={2} allowFontScaling={false} style={{ lineHeight: size * 1.12, letterSpacing: -size * 0.02, marginLeft: -1 }}>{of.title}</T>
              <T size={14} color={colors.muted} numberOfLines={1} style={{ marginTop: 3 }}>{[of.says, of.pick ? '' : of.free.says].filter(Boolean).join('. ')}</T>
            </Press>
            <View style={{ marginTop: space.m }}><MomentButtons of={of} large /></View>
          </View>
          <View style={{ gap: space.s }}>{sticky}{plus}</View>
        </View>
        <Strip of={of} height={26} hours />
      </Spot>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}>
        {cells.map((c) => (
          <Tile key={c.id} bare cell={c} onHold={hold(c)} style={{ width: (width - 18) / 2, height: each, flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <View style={{ width: 24, alignItems: 'center' }}><Sign id={c.id} icon={c.icon} accent={c.accent} ink={colors.ink} /></View>
            <View style={{ flex: 1 }}>
              <T strong size={14.5} numberOfLines={1} allowFontScaling={false}>{c.title}</T>
              <T size={12} color={colors.muted} numberOfLines={1} allowFontScaling={false}>{c.summary?.short ?? ''}</T>
            </View>
          </Tile>
        ))}
      </View>
    </View>
  );
}

/** Every space as a cell. The clock in the middle opens what the cell of the clock would. */
function drawn(cells: Cell[]): Cell[] {
  return cells.filter((c) => c.id !== 'clock').map((c) => (c.summary?.draw ? c : { ...c, summary: { detail: '', lines: [], ...c.summary, draw: <Drawing name={c.icon} /> } }));
}

const topRow = 50;
/** What it is about, in full: on the rings there isn't always room for all of its name. On top, because it is the first thing to see. */
function Headline({ of }: { of: Moment }) {
  const { colors } = useLook();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, height: topRow }}>
      <Press accessibilityRole="button" accessibilityLabel={of.label} onPress={of.press} style={{ flex: 1 }}>
        <Caption of={of} />
        {/* Three buttons leave less room for a long name. */}
        <T strong size={of.asked && of.title.length > 12 ? 15 : of.title.length > 18 ? 18 : 22} color={colors.ink} numberOfLines={of.asked ? 2 : 1} allowFontScaling={false} style={of.asked && of.title.length > 12 && { lineHeight: 17 }}>{of.title}</T>
      </Press>
      <MomentButtons of={of} />
    </View>
  );
}

/** The clock with its rings, and every space as a cell around it. */
function RingsHome({ clock, of, cells, width, room, hold }: Layout) {
  const { page } = useLook();
  // A little wider than other things on the page: the clock needs it.
  const wide = width + 2 * (page - 5);
  const every = drawn(cells);
  const free = room - topRow - space.s;
  const places = orbit(every.length, wide, free);
  const spare = Math.max(0, free - places.height);
  return (
    <View style={{ gap: space.s }}>
      <Headline of={of} />
      <View style={{ marginHorizontal: 5 - page, marginTop: Math.floor(spare * 0.4), height: places.height }}>
        <Shadows cells={every} places={places.cells} />
        <View style={{ position: 'absolute', left: places.clock.x, top: places.clock.y }}><Spot name="today"><RingClock of={of} size={places.size} clock={clock} /></Spot></View>
        {every.map((c, i) => <Around key={c.id} cell={c} place={places.cells[i]} onHold={hold(c)} />)}
      </View>
    </View>
  );
}

/** The clock with its rings, and every space in a honeycomb under them. */
function HoneycombHome({ clock, of, cells, width, room, hold }: Layout) {
  const { page } = useLook();
  const wide = width + 2 * (page - 8);
  const every = drawn(cells);
  const free = room - topRow - space.s;
  const places = comb(every.length, wide, free);
  const spare = Math.max(0, free - places.height);
  const small = (places.cells[0]?.width ?? 0) < 76;
  const says = (c: Cell) => (small || !c.summary?.short ? undefined : c.summary.short);
  return (
    <View style={{ gap: space.s }}>
      <Headline of={of} />
      <View style={{ marginHorizontal: 8 - page, marginTop: Math.floor(spare * 0.4), height: places.height }}>
        <Shadows cells={every} places={places.cells} />
        <View style={{ position: 'absolute', left: (wide - places.size) / 2, top: 0 }}><Spot name="today"><RingClock of={of} size={places.size} clock={clock} /></Spot></View>
        {every.map((c, i) => <Around key={c.id} cell={c} place={places.cells[i]} says={says(c)} onHold={hold(c)} />)}
      </View>
    </View>
  );
}

/** The colour of each space lies softly around its cell. They are drawn together, so that none falls on another cell. */
const Shadows = ({ cells, places }: { cells: Cell[]; places: Place[] }) => cells.map((c, i) => (c.accent.cell.shadow ? <Shadow key={c.id} {...places[i]} color={c.accent.cell.shadow} /> : null));

/** A space as a cell, with a drawing of how it is doing. */
function Around({ cell, place, says, onHold }: { cell: Cell; place: Place; /** A word or two under its name. */ says?: string; onHold?: () => void }) {
  const { mode } = useLook();
  const { width, height } = place;
  const { accent, title } = cell;
  const line = cell.dot?.level === 'red' ? glow[mode].line : accent.cell.line;
  const draws = height * (says === undefined ? 0.42 : 0.38);
  const body = (
    <>
      <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}><Path d={hexagon(width, height, 1)} fill={accent.cell.fill} stroke={line} strokeWidth={line === accent.cell.line ? 1.1 : 1.9} /></Svg>
      <Press accessibilityRole="button" accessibilityLabel={cell.label} onPress={cell.onPress} onLongPress={onHold} testID={`cell-${cell.id}`} style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
        <Ink value={accent.cell.mark}><View style={{ height: draws, justifyContent: 'center', transform: [{ scale: draws / 46 }] }}>{cell.summary?.draw}</View></Ink>
        {cell.id === 'business' ? <Pointed /> : null}
        <T strong size={Math.min(says === undefined ? 12.5 : 13.5, (width - 10) / (title.length * 0.58))} color={accent.cell.word} numberOfLines={1} allowFontScaling={false} style={{ paddingHorizontal: 4, lineHeight: 16 }}>{title}</T>
        {says ? <T size={10.5} color={accent.cell.word} numberOfLines={1} allowFontScaling={false} style={{ paddingHorizontal: 7, lineHeight: 13, opacity: 0.85 }}>{says}</T> : null}
      </Press>
      {cell.premium ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: height * 0.04, alignItems: 'center' }}><Lock size={9} color={accent.cell.word} /></View> : null}
      <View pointerEvents="none" style={{ position: 'absolute', right: width * 0.08, top: height * 0.13 }}><Marker dot={cell.dot} style={{ position: 'relative' }} /></View>
    </>
  );
  const at = { position: 'absolute' as const, left: place.x, top: place.y, width, height };
  return <View style={at} pointerEvents="box-none">{body}</View>;
}

/** Cells in rows that lie in each other, for a page that has more than a picture. */
export function CellRows({ cells }: { cells: Cell[] }) {
  const [wide, setWide] = useState(0);
  const every = cells.map((c) => (c.summary?.draw ? c : { ...c, summary: { detail: '', lines: [], ...c.summary, draw: <Drawing name={c.icon} /> } }));
  const { cells: places, height } = rows(every.length, wide);
  return (
    <View testID="spaces" onLayout={(e) => setWide(Math.floor(e.nativeEvent.layout.width))} style={{ width: '100%', maxWidth: 480, alignSelf: 'center', height }}>
      {wide ? <Shadows cells={every} places={places} /> : null}
      {wide ? every.map((c, i) => <Around key={c.id} cell={c} place={places[i]} says={places[i].width < 76 ? undefined : c.summary?.short ?? ''} />) : null}
    </View>
  );
}

/** The rings that go together and apart and the house are pages of their own, in features/together and features/house. */
const ways: Record<Top, (props: Layout) => ReactNode> = { honeycomb: HoneycombHome, horizon: HorizonHome, tiles: TilesHome, now: NowHome, rings: RingsHome, together: RingsHome, house: RingsHome };

/** A space, whatever it looks like: what can't wait has a gold line. */
function Tile({ cell, bare, style, onHold, onWidth, children }: { cell: Cell; /** Only a line above it. */ bare?: boolean; style: ViewStyle; onHold?: () => void; onWidth?: (width: number) => void; children: ReactNode }) {
  const { colors, mode } = useLook();
  const urgent = cell.dot?.level === 'red';
  const { shadow } = cell.accent.cell;
  return (
    <Press accessibilityRole="button" accessibilityLabel={cell.label} onPress={cell.onPress} onLongPress={onHold} testID={`cell-${cell.id}`} onLayout={onWidth && ((e) => onWidth(e.nativeEvent.layout.width))}
      style={[bare ? { borderTopWidth: urgent ? 1.6 : 1, borderColor: colors.line } : [styles.tile, { backgroundColor: colors.surface, borderColor: colors.line }, shadow && { borderColor: cell.accent.cell.line, boxShadow: `0 3px 12px ${shadow}8C` }], urgent && { borderColor: glow[mode].line }, style]}>
      {children}
      {cell.id === 'business' ? <Pointed /> : null}
      {cell.premium ? <View pointerEvents="none" style={bare ? { alignSelf: 'center' } : { position: 'absolute', right: 11, bottom: 7 }}><Lock size={9.5} color={colors.muted} /></View> : null}
      <Marker dot={cell.dot} style={bare ? { position: 'relative' } : { position: 'absolute', right: 4, top: 4 }} />
    </Press>
  );
}

/** A quiet round button. The walk through the app points at some of them. */
function Round({ spot, label, full, onPress, children }: { spot: 'note' | 'sticky'; label: string; full?: boolean; onPress: () => void; children: ReactNode }) {
  const { colors, accents } = useLook();
  return (
    <View ref={useSpot(spot)} collapsable={false}>
      <Press accessibilityRole="button" accessibilityLabel={label} hitSlop={3} onPress={onPress} style={[styles.round, full ? { backgroundColor: accents.home.fill, borderColor: accents.home.fill } : { backgroundColor: colors.surface, borderColor: colors.line }]}>{children}</Press>
    </View>
  );
}
/** Inside what the walk points at, as large as it. */
const Pointed = () => <View ref={useSpot('business')} collapsable={false} pointerEvents="none" style={StyleSheet.absoluteFill} />;
const Spot = ({ name, children }: { name: 'today'; children: ReactNode }) => <View ref={useSpot(name)} collapsable={false}>{children}</View>;

const styles = StyleSheet.create({
  tile: { ...stone, borderWidth: 1 },
  round: { width: round, height: round, borderRadius: round / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  next: { flexDirection: 'row', alignItems: 'center' },
  word: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, height: '100%' },
  mark: { width: 4, height: 19, borderRadius: 2, borderWidth: 1 },
});
