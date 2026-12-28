import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Press } from '@/components/motion';
import { Icon, T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { forgotten, howLong as howLongSince } from '@/features/busy/busy';
import { BusySheet } from '@/features/busy/card';
import { useBusy } from '@/features/busy/provider';
import { signOf } from '@/features/calendar/picture';
import { hands } from '@/features/clock/dial';
import { useNow } from '@/features/clock/store';
import { addDays, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { pieceOf, space, type Area } from '@/theme';
import { kindOf } from './arch';
import { freeFrom, isLoose, piecesOf, shapeOf, type Piece } from './pieces';
import { toTime, type Loose, type Slot } from './plan';
import { onRing, placeAt, type Dot } from './rings';
import { Bezel, RingChoice, useAhead, type Edge, type OnAdd } from './rings-view';
import { SlotSheet, useTickSlot } from './slot-sheet';
import type { Day } from './use-day';

type View_ = ReturnType<typeof useAhead>;
const keyOf = (d: Dot) => `${d.day}${d.slot.id}`;
const names: Record<Area, string> = { home: 'Home', me: 'Me', us: 'Us', household: 'Household', business: 'Business', kids: 'Kids', calendar: 'Calendar', money: 'Money', tax: 'Tax pot' };
/** What a piece is about, and with that its colour. */
const areaOf = (view: View_, dot: Dot): Area | undefined => { const ring = view.shown.find((r) => view.on(r)(dot)); return ring && (dot.slot.forKids || dot.slot.kind === 'want') ? 'kids' : ring; };
const belongs = (focus: Area, area: Area | undefined, { slot }: Dot) => (focus === 'calendar' ? slot.kind === 'event' || slot.kind === 'work' : area === focus || (focus === 'household' && area === 'kids'));
const howLong = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60}` : ''}`);
/** Someone who looked at something and left finds the usual again. */
const forgets = 15_000;

/** A browser also calls letting go after a slide a press. */
let slidAt = -1000;
const noteSlide = () => { slidAt = performance.now(); };
const justSlid = () => performance.now() - slidAt < 350;

/** Which piece someone looks at, and which space the ring is about for now. */
export function useLooking() {
  const [pick, setPick] = useState<string | null>(null);
  const [focus, setFocus] = useState<Area | null>(null);
  useEffect(() => { if (!pick) return; const timer = setTimeout(() => setPick(null), forgets); return () => clearTimeout(timer); }, [pick]);
  return { pick, setPick, focus, hold: (area: Area | null) => { tick(); setPick(null); setFocus((now) => (now === area ? null : area)); } };
}
type Looking = ReturnType<typeof useLooking>;

/** The next twelve hours as one ring: everything is as long as it takes, in the colour of whose it is. Filled has its time, dashed goes wherever there is room. The words are in the middle, about what is next or what someone touches. */
export function OneRing({ all, view, size, looking, edge, onAdd, onOpen, morning, apart }: { /** What someone is doing now is on a card of its own. */ apart?: boolean; all: Day; view: View_; size: number; looking: Looking; edge?: Edge; onAdd: OnAdd; /** Unfolds the day. */ onOpen: () => void; /** Starts it, for who hasn't yet. */ morning?: () => void }) {
  const { accents, mode, colors } = useLook();
  const { me } = useCouple();
  const busy = useBusy();
  const tickSlot = useTickSlot(today(), all);
  const [sheet, setSheet] = useState<Dot | null>(null);
  const [more, setMore] = useState(false);
  const clock = useNow(false);
  const time = hands(clock);
  const { pick, setPick, focus, hold } = looking;
  const minute = all.minute ?? 0;
  const now = minute / 2;
  const middle = size / 2;
  const outer = middle - 10;
  const inner = outer - Math.min(48, size * 0.152);
  const paints = useMemo(() => Object.fromEntries((Object.keys(accents) as Area[]).map((a) => [a, pieceOf(accents[a].fill, mode)])) as Record<Area, ReturnType<typeof pieceOf>>, [accents, mode]);
  const pieces = piecesOf(view.dots.filter((d) => areaOf(view, d)), minute).map((p) => ({ ...p, key: keyOf(p.dot), area: areaOf(view, p.dot)! }));
  const inFocus = (p: (typeof pieces)[number]) => !focus || belongs(focus, p.area, p.dot);
  const chosen = pieces.find((p) => p.key === pick);
  const running = !chosen && !focus && !apart ? busy.mine : undefined;
  const next = focus ? pieces.find(inFocus) : pieces.find((p) => view.next && p.key === keyOf(view.next));
  const about = chosen ?? (running ? pieces.find((p) => p.dot.slot.id === running.item_id || all.entries.get(p.dot.slot.id)?.id === running.item_id) : next);
  const paint = paints[about?.area ?? focus ?? 'home'];

  const open = (dot: Dot) => { tick(); const known = (dot.day ? view.tomorrow : all).entries.get(dot.slot.id); if (known) known.open(); else setSheet(dot); };
  const laneOf = (p: Piece) => { const each = (outer - inner - 4) / p.lanes; const to = outer - 2 - p.lane * each; return [to - each + (p.lanes > 1 ? 1 : 0), to]; };
  /** What is under a finger: a piece, an empty time, or nothing. */
  const at = (x: number, y: number) => {
    const place = placeAt(x, y, { size, radii: [(inner + outer) / 2], bands: [outer - inner + 10], now: minute });
    if (!place) return null;
    const [dx, dy] = [x - middle, y - middle];
    const away = ((((Math.atan2(dx, -dy) * 180) / Math.PI - now) % 360) + 360) % 360 * 2;
    const r = Math.hypot(dx, dy);
    const here = pieces.filter((p) => away >= p.from - 1 && away <= p.to + 1);
    return { place, piece: here.find((p) => { const [a, b] = laneOf(p); return r >= a && r <= b; }) ?? here[0] };
  };
  const look = (key: string) => { if (key !== pick) { tick(); setPick(key); } };
  const touch = (x: number, y: number) => {
    if (justSlid()) return;
    const hit = at(x, y);
    if (hit?.piece) { if (hit.piece.key === pick) setPick(null); else look(hit.piece.key); }
    else if (hit) { tick(); onAdd(focus === 'business' ? 'business' : focus === 'me' ? 'me' : focus === 'us' ? 'us' : 'household', addDays(today(), hit.place.day), hit.place.minute); }
  };
  const slide = Gesture.Pan().runOnJS(true).minDistance(8)
    .onTouchesDown((e, state) => { const [t] = e.allTouches; if (!t || e.numberOfTouches > 1 || !at(t.x, t.y)) state.fail(); })
    .onUpdate((e) => { if (!at(e.x - e.translationX, e.y - e.translationY)) return; noteSlide(); const hit = at(e.x, e.y); if (hit?.piece) look(hit.piece.key); });

  const slot = about?.dot.slot;
  const mine = !slot?.person || slot.person === me.id;
  const startable = slot && !about!.dot.day ? all.startable(slot) : null;
  const canTick = slot && !about!.dot.day && mine && ['task', 'todo', 'routine'].includes(slot.kind);
  const title = slot?.title ?? running?.title ?? (morning ? 'Start my day' : focus ? 'Nothing to come' : 'Nothing planned');
  const caption = morning && !chosen && !focus && !running ? 'Good morning' : chosen ? `${chosen.dot.day ? 'Tomorrow ' : ''}${toTime(slot!.from)} to ${toTime(slot!.to)}` : running ? 'You’re on' : focus && !slot ? names[focus]
    : !slot ? 'Today' : about!.dot.away <= 0 ? 'Now' : about!.dot.away <= 60 ? `In ${about!.dot.away} min` : `${about!.dot.day ? 'Tomorrow' : 'At'} ${toTime(slot.from)}`;
  const says = morning && !chosen && !focus && !running ? '' : chosen ? names[chosen.area] : running ? (forgotten(running, clock) ? 'Still at it?' : howLongSince(running, clock)) : slot ? howLong(slot.to - slot.from) : focus ? '' : 'Tap the ring to add';
  const wide = inner * 1.66;
  // On a small phone there is one button. The words do the same as the other one.
  const roomy = size >= 265;
  const longest = Math.max(...title.split(' ').map((w) => w.length));
  const large = Math.min(size * 0.082, wide / (longest * 0.6));
  const greet = Boolean(morning && !chosen && !focus && !running);
  const press = greet ? morning! : slot && chosen ? () => open(chosen.dot) : running ? () => setMore(true) : onOpen;
  return (
    <View testID="ring" style={{ width: size, height: size }}>
      <GestureDetector gesture={slide}>
        <View style={{ width: size, height: size }}>
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Circle cx={middle} cy={middle} r={(inner + outer) / 2} fill="none" stroke={mode === 'dark' ? '#111116' : '#E8E5EF'} strokeWidth={outer - inner} />
            {edge?.length ? <Bezel edge={edge} middle={middle} /> : null}
            {Array.from({ length: 12 }, (_, i) => { const [[x1, y1], [x2, y2]] = [onRing(i * 30, middle - (i % 3 ? 7 : 8.5), middle), onRing(i * 30, middle - 4.5, middle)]; return <Line key={i} {...{ x1, y1, x2, y2 }} stroke={colors.ink} strokeOpacity={i % 3 ? 0.45 : 1} strokeWidth={i % 3 ? 1.2 : 2} strokeLinecap="round" />; })}
            {pieces.map((p) => {
              const [a, b] = laneOf(p);
              const loose = isLoose(p.dot.slot);
              const { fill, line } = paints[p.area];
              const lit = p.key === chosen?.key;
              return <Path key={p.key} testID={loose ? 'loose' : 'piece'} d={shapeOf(now + p.from / 2 + 0.6, now + p.to / 2 - 0.6, a, b, middle)} opacity={(chosen && !lit) || !inFocus(p) ? 0.28 : 1} fill={loose ? 'none' : fill} stroke={lit ? colors.ink : line} strokeWidth={lit ? 2.2 : 1.2} strokeDasharray={loose && !lit ? '3.5 3' : undefined} strokeLinejoin="round" />;
            })}
          </Svg>
          <Pressable testID="touch" accessibilityRole="button" accessibilityLabel="Add to your day" style={{ position: 'absolute', width: size, height: size, borderRadius: middle }}
            onPress={(e) => { const at = e.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number }; touch(at.locationX ?? at.offsetX ?? 0, at.locationY ?? at.offsetY ?? 0); }} />
          {pieces.map((p) => {
            const [a, b] = laneOf(p);
            const degrees = now + (p.from + p.to) / 4;
            const long = ((p.to - p.from) / 2) * (Math.PI / 180) * ((a + b) / 2) - 3;
            // Too short for a drawing is only a colour. The middle says what it is.
            const icon = Math.min(20, long * 0.78, (b - a) * 0.62);
            const box = Math.max(20, Math.min(b - a, long));
            const [x, y] = onRing(degrees, (a + b) / 2, middle);
            return (
              <Pressable key={p.key} accessibilityRole="button" accessibilityLabel={`${p.dot.day ? 'Tomorrow ' : ''}${toTime(p.dot.slot.from)} ${p.dot.slot.title}, ${names[p.area]}${p === next ? ', next' : ''}`} accessibilityState={{ selected: p.key === chosen?.key }}
                onPress={() => { if (justSlid()) return; if (p.key === pick) setPick(null); else look(p.key); }} style={[styles.center, { position: 'absolute', left: x - box / 2, top: y - box / 2, width: box, height: box, opacity: (chosen && p.key !== chosen.key) || !inFocus(p) ? 0.35 : 1 }]}>
                {icon >= 10 ? <Icon name={signOf({ title: p.dot.slot.title, source: { kind: kindOf[p.dot.slot.kind] } as never })} size={icon} color={isLoose(p.dot.slot) ? paints[p.area].mark : paints[p.area].ink} /> : null}
              </Pressable>
            );
          })}
          <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
            {(() => { const [[x1, y1], [x2, y2]] = [onRing(time.hour, inner - 5, middle), onRing(time.hour, outer + 4, middle)]; return <Line {...{ x1, y1, x2, y2 }} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />; })()}
          </Svg>
        </View>
      </GestureDetector>
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.center]}>
        <Press accessibilityRole="button" accessibilityLabel={greet ? 'Start my day' : chosen ? `Open ${title}` : running ? `More about ${title}` : `Unfold your day. ${caption}: ${title}`} onPress={press} style={[styles.center, { width: wide }]}>
          <T testID="about" strong size={11.5} color={paint.mark} allowFontScaling={false} style={{ letterSpacing: 0.7, textTransform: 'uppercase' }}>{caption}</T>
          <T strong size={large} color={colors.ink} numberOfLines={2} allowFontScaling={false} style={{ textAlign: 'center', lineHeight: large * 1.18 }}>{title}</T>
          {says ? <T size={12.5} color={colors.muted} allowFontScaling={false}>{says}</T> : null}
        </Press>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
          {chosen ? <>
            {roomy || !canTick ? <Small label="Open" name={`Open ${title}`} paint={paint} onPress={() => open(chosen.dot)} /> : null}
            {canTick ? <Small full label="Done" name={`Complete ${title}`} paint={paint} onPress={() => { tick(); setPick(null); void tickSlot(slot!); }} /> : null}
          </> : focus ? <Small label="Show all" paint={paint} onPress={() => hold(null)} />
            : running ? <>{roomy ? <Small label="More" paint={paint} onPress={() => setMore(true)} /> : null}<Small full label="Stop" name={`Stop ${title}`} paint={paint} onPress={busy.stop} /></>
              : startable && !greet ? <Small full label="Start" name={`Start ${title}`} paint={paint} onPress={() => { tick(); busy.start(startable); }} /> : null}
        </View>
      </View>
      {sheet ? <SlotSheet key={sheet.slot.id} slot={sheet.slot} day={addDays(today(), sheet.day)} all={sheet.day ? view.tomorrow : all} onClose={() => setSheet(null)} /> : null}
      {more && busy.mine ? <BusySheet activity={busy.mine} onClose={() => setMore(false)} /> : null}
      {all.sheets}{view.tomorrow.sheets}
    </View>
  );
}

function Small({ label, name = label, full, paint, onPress }: { label: string; name?: string; full?: boolean; paint: ReturnType<typeof pieceOf>; onPress: () => void }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={name} hitSlop={8} onPress={onPress} style={[styles.small, { borderColor: paint.line, backgroundColor: full ? paint.fill : undefined }]}>
      <T strong size={13} color={full ? paint.ink : paint.mark} allowFontScaling={false}>{label}</T>
    </Press>
  );
}

export const fitsHeight = 68;
/** The next time that is free, and up to three things that could go there. */
export function useFits(all: Day, view: View_, width: number) {
  const { me } = useCouple();
  const own = (s: Pick<Slot, 'person'>) => !s.person || s.person === me.id;
  const { mine } = useBusy();
  const minute = all.minute ?? 0;
  // What is in the middle of the ring isn't said twice.
  const said = [mine?.item_id, mine ? null : view.next?.slot.id];
  const free = freeFrom(all.slots.filter((s) => !s.done && own(s) && !isLoose(s)), minute);
  const onRing = view.dots.filter((d) => !d.day && isLoose(d.slot) && !said.includes(d.slot.id) && own(d.slot) && areaOf(view, d));
  const list: { item: Slot | Loose; key: string | null; area: Area }[] = [
    ...onRing.map((d) => ({ item: d.slot, key: keyOf(d), area: areaOf(view, d)! })),
    ...all.later.filter((l) => own(l) && !said.includes(l.id) && !onRing.some((d) => d.slot.id === l.id) && view.shown.includes(l.kind === 'todo' ? 'business' : 'household')).map((l) => ({ item: l, key: null, area: (l.kind === 'todo' ? 'business' : 'household') as Area })),
  ];
  const most = free ? Math.min(3, Math.floor((free.to - free.from) / 30)) : 1;
  const says = !free ? 'A full day. Only if you feel like it:' : free.from <= minute ? (free.open ? 'Free from now on. Fits in:' : `Free until ${toTime(free.to)}. Fits in:`) : free.open ? `Free from ${toTime(free.from)}. Fits in:` : `Free from ${toTime(free.from)} to ${toTime(free.to)}. Fits in:`;
  // Only as many as can be read in full, but always one.
  let left = width;
  const shown = list.slice(0, Math.max(1, most)).filter(({ item }, i) => { left -= item.title.length * 7.2 + 56; return !i || left >= 0; });
  return { says, from: free?.from ?? minute, list: shown };
}

export function Fits({ all, fits, looking }: { all: Day; fits: ReturnType<typeof useFits>; looking: Looking }) {
  const { accents, mode, colors } = useLook();
  const tickSlot = useTickSlot(today(), all);
  const [open, setOpen] = useState<Slot | null>(null);
  return (
    <View style={{ gap: 6, height: fitsHeight - space.s }}>
      <T kind="small" size={13} numberOfLines={1}>{fits.says}</T>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {fits.list.map(({ item, key, area }) => {
          const { line, mark } = pieceOf(accents[area].fill, mode);
          return (
            <View key={item.id} style={[styles.pill, { borderColor: line, backgroundColor: colors.surface }]}>
              <Pressable accessibilityRole="checkbox" accessibilityLabel={`Complete ${item.title}`} accessibilityState={{ checked: false }} aria-checked={false} hitSlop={4} onPress={() => { tick(); void tickSlot({ ...item, done: false }); }} style={styles.check}><View style={{ width: 15, height: 15, borderRadius: 8, borderWidth: 1.8, borderColor: mark }} /></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Look at ${item.title}`} style={styles.word} onPress={() => { tick(); if (key) looking.setPick(key); else setOpen({ ...item, from: fits.from, to: fits.from + 30, done: false }); }}><T size={13} numberOfLines={1} allowFontScaling={false}>{item.title}</T></Pressable>
            </View>
          );
        })}
      </View>
      {open ? <SlotSheet key={open.id} slot={open} day={today()} all={all} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

/** On a card of its own, above the spaces. */
export function OneRingCard({ all, onOpen, onAdd, children }: { all: Day; onOpen: () => void; onAdd: OnAdd; children?: ReactNode }) {
  const { pad } = useLook();
  const [width, setWidth] = useState(0);
  const view = useAhead(all);
  const looking = useLooking();
  return (
    <View style={{ gap: space.s }}>
      <View testID="rings" style={{ marginHorizontal: 6 - pad, alignItems: 'center', minHeight: width || 280 }} onLayout={(e) => setWidth(Math.min(400, Math.floor(e.nativeEvent.layout.width)))}>
        {width ? <OneRing all={all} view={view} size={width} looking={looking} onAdd={onAdd} onOpen={onOpen} apart /> : null}
      </View>
      {children}
      <RingChoice />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: 30, paddingHorizontal: 15, borderRadius: 15, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, height: 36, borderRadius: 18, borderWidth: 1.2 },
  check: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  word: { flexShrink: 1, height: 34, justifyContent: 'center', paddingRight: 13 },
});
