import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Line, Path, Text as SvgText, TextPath } from 'react-native-svg';
import { useBreath } from '@/components/badge';
import { Press } from '@/components/motion';
import { Icon, T, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { signOf } from '@/features/calendar/picture';
import { hands } from '@/features/clock/dial';
import { useNow } from '@/features/clock/store';
import { useBridges, useCheckIns, useSubmissions, useSuggestions } from '@/features/dashboard/data';
import { bridgeStage } from '@/features/us/bridge';
import { ideaStage } from '@/features/us/ideas';
import { checkInStatus, stageOf } from '@/features/us/status';
import { addDays, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { jewelOf, onBackground, space, type Area } from '@/theme';
import { kindOf } from './arch';
import { toTime, type Slot } from './plan';
import { ahead, bend, degreesOf, fold, freeSpot, low, nextOf, onRing, placeAt, ringOf, rings, sizes, workRingOf, workRings, type Dot, type Ring, type Wheel } from './rings';
import { beside } from './sky';
import { SlotSheet } from './slot-sheet';
import { useDay, type Day } from './use-day';

/** A spiral that is hardly there, behind the time. */
const spiral = (r: number, middle: number) => Array.from({ length: 73 }, (_, i) => onRing(i * 15, (r * i) / 72, middle)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/** What waits for this person between the two of them: it makes the ring of Us pulse. */
function usePending(): { label: string; href: Href } | null {
  const { me, partner, partnerName, couple, relationship } = useCouple();
  const [checkIns, submissions, bridges, ideas] = [useCheckIns().data, useSubmissions().data, useBridges().data ?? [], useSuggestions().data ?? []];
  if (!couple || !partner || !checkIns || !submissions) return null;
  const turn = (href: Href) => ({ label: 'Your turn', href });
  if (checkIns[0] && stageOf(checkIns[0].id, submissions, me.id) === 'answer') return turn(`/us/check-ins/${checkIns[0].id}`);
  const bridge = bridges.find((b) => bridgeStage(b, me.id) === 'write');
  if (bridge) return turn(`/us/bridges/${bridge.id}`);
  if (ideas.some((s) => ideaStage(s, me.id) === 'answer')) return turn('/us/suggestions');
  return checkInStatus(checkIns, submissions, me.id, partnerName, relationship?.check_in_every_days ?? 14).due ? { label: 'Check-in', href: '/us/check-ins' } : null;
}

const names: Record<Ring, string> = { me: 'Me', us: 'Us', household: 'Household', business: 'Business', todo: 'To do', plan: 'Planned' };
/** Whose colour a ring has. */
const areaOf = (ring: Ring): Area => (ring === 'todo' ? 'business' : ring === 'plan' ? 'tax' : ring);
type Own = (typeof rings)[number];
/** The rings someone has, and those that are away. */
function useShown() {
  const { couple, settings } = useCouple();
  const { change } = useSettings();
  const mine = rings.filter((r) => (r !== 'us' || couple) && (r !== 'business' || settings.business));
  const off = settings.style.rings ?? [];
  const seen = mine.filter((r) => !off.includes(r));
  // There is always one left.
  const shown = seen.length ? seen : mine.slice(0, 1);
  const toggle = (ring: Own) => { tick(); void change({ style: { ...settings.style, rings: shown.includes(ring) ? [...mine.filter((r) => !shown.includes(r)), ring] : mine.filter((r) => !shown.includes(r) && r !== ring) } }); };
  return { mine, shown, toggle };
}

/** What lies on the rings now, what lights up, and what doesn't fit yet. */
export function useAhead(all: Day, /** One of the two, or all of them on one. */ wheel?: Wheel) {
  const { me, couple } = useCouple();
  const { shown: chosen } = useShown();
  const life = chosen.filter((r) => r !== 'business');
  const shown: Ring[] = wheel === 'work' ? [...workRings] : wheel === 'life' ? (life.length ? life : ['me']) : chosen;
  const tomorrow = useDay(addDays(today(), 1), null, all.later);
  const { dots, later, laterDay } = ahead(all.slots, tomorrow.slots, all.minute ?? 0);
  const on = (ring: Ring) => ({ slot }: { slot: Slot }) => (wheel === 'work' ? workRingOf(slot) : ringOf(slot, me.id, couple)) === ring;
  const next = nextOf(dots.filter((d) => shown.some((r) => on(r)(d))));
  const rest = later.filter((slot) => shown.some((r) => on(r)({ slot })));
  return {
    shown, tomorrow, dots, on, next,
    /** How long until then, in a word or two. */
    when: next ? (next.away <= 0 ? 'Now' : next.away <= 60 ? `In ${next.away} min` : `${next.day ? 'Tomorrow' : 'Next'} ${toTime(next.slot.from)}`) : '',
    rest: rest.length ? `${laterDay ? 'Tomorrow' : 'Later today'}: ${rest.slice(0, 4).map((s) => `${s.title} at ${toTime(s.from)}`).join(', ')}${rest.length > 4 ? ` and ${rest.length - 4} more` : ''}` : '',
  };
}

/** The next twelve hours on a clock with a ring for each part of life. The white hand is now, and what is still to come lies at its time. */
export function RingClock({ all, view, size, middle, onAdd }: { all: Day; view: ReturnType<typeof useAhead>; size: number; middle: Middle; /** Someone touched a place with nothing on it. */ onAdd?: OnAdd }) {
  const [open, setOpen] = useState<Dot | null>(null);
  const pending = usePending();
  const { shown, tomorrow, dots, on, next } = view;
  const show = (dot: Dot) => { tick(); const known = (dot.day ? tomorrow : all).entries.get(dot.slot.id); if (known) known.open(); else setOpen(dot); };
  return (
    <>
      <Dial size={size} shown={shown} dotsOf={(r) => dots.filter(on(r))} next={next} minute={all.minute ?? 0} pending={shown.includes('us') ? pending : null} onDot={show} middle={middle} onAdd={onAdd} />
      {open ? <SlotSheet key={open.slot.id} slot={open.slot} day={addDays(today(), open.day)} all={open.day ? tomorrow : all} onClose={() => setOpen(null)} /> : null}
      {all.sheets}{tomorrow.sheets}
    </>
  );
}

/** On a card of its own: with the names of the rings under it. */
export function Rings({ all, onOpen }: { all: Day; onOpen: () => void }) {
  const { pad } = useLook();
  const [width, setWidth] = useState(0);
  const view = useAhead(all);
  return (
    <View style={{ gap: space.s }}>
      {/* As wide as the card allows, because there are words on it. */}
      <View testID="rings" style={{ marginHorizontal: 6 - pad, alignItems: 'center', minHeight: width || 280 }} onLayout={(e) => setWidth(Math.min(440, Math.floor(e.nativeEvent.layout.width)))}>
        {width ? <RingClock all={all} view={view} size={width} middle={{ says: 'TODAY', label: 'Unfold today', onPress: onOpen }} /> : null}
      </View>
      {view.rest ? <T kind="small" size={13} numberOfLines={2} style={{ textAlign: 'center' }}>{view.rest}</T> : null}
      <RingChoice />
    </View>
  );
}

/** Which rings there are, and which colour is whose. */
export function RingChoice() {
  const { accents } = useLook();
  const { mine, shown, toggle } = useShown();
  return (
    <View style={styles.legend}>
      {mine.map((ring) => {
        const here = shown.includes(ring);
        return (
          <Press key={ring} accessibilityRole="switch" accessibilityLabel={`${names[ring]} ring`} accessibilityState={{ checked: here }} aria-checked={here} disabled={here && shown.length === 1} hitSlop={4} onPress={() => toggle(ring)}
            style={[styles.chip, { backgroundColor: here ? accents[areaOf(ring)].soft : undefined, borderColor: accents[areaOf(ring)].soft }]}>
            <View style={[styles.key, { borderColor: accents[areaOf(ring)].strong, backgroundColor: here ? accents[areaOf(ring)].strong : undefined }]} />
            <T kind="small" size={12.5} strong={here} color={here ? accents[areaOf(ring)].strong : undefined}>{names[ring]}</T>
          </Press>
        );
      })}
    </View>
  );
}

/** The other wheel, small enough to stand among the cells: how full it is, and one tap to change places. */
export function MiniWheel({ view, minute, size }: { view: ReturnType<typeof useAhead>; minute: number; size: number }) {
  const { accents, mode } = useLook();
  const middle = size / 2;
  const { radii, bands } = sizes(view.shown.map(() => true), size + 28, 13);
  const [x, y] = onRing(degreesOf(minute), middle - 2, middle);
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Circle cx={middle} cy={middle} r={middle - 0.6} fill="#0B0920" stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={1.2} />
      {view.shown.map((ring, i) => <Circle key={ring} cx={middle} cy={middle} r={radii[i]} fill="none" stroke={jewelOf(accents[areaOf(ring)].fill, mode).ring} strokeWidth={bands[i]} />)}
      {view.shown.flatMap((ring, i) => view.dots.filter(view.on(ring)).map((d) => { const [cx, cy] = onRing(degreesOf(minute + d.away), radii[i], middle); return <Circle key={ring + d.day + d.slot.id} cx={cx} cy={cy} r={2.6} fill={jewelOf(accents[areaOf(ring)].fill, mode).ink} />; }))}
      <Line x1={middle} y1={middle} x2={x} y2={y} stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

/** Under the time: a word or two, and what a press does. */
export type OnAdd = (ring: Ring, day: string, minute: number) => void;
interface Middle { says: string; label: string; onPress: () => void }
function Dial({ size, shown, dotsOf, next, minute, pending, onDot, onAdd, middle: { says, label, onPress } }: {
  onAdd?: OnAdd;
  size: number; shown: Ring[]; dotsOf: (ring: Ring) => Dot[]; /** Lights up, with the way from now to it. */ next?: Dot; minute: number; pending: { label: string; href: Href } | null; onDot: (dot: Dot) => void; middle: Middle;
}) {
  const { accents, lettering, mode } = useLook();
  const time = hands(useNow(false));
  const breath = useBreath();
  const middle = size / 2;
  const { bands, radii, outer, inner } = sizes(shown.map((ring) => Boolean(onAdd) || dotsOf(ring).length > 0 || (ring === 'us' && pending !== null)), size, onAdd ? 62 : undefined);
  const now = degreesOf(minute);
  const hand = (degrees: number, from: number, to: number) => { const [[x1, y1], [x2, y2]] = [onRing(degrees, from, middle), onRing(degrees, to, middle)]; return { x1, y1, x2, y2 }; };
  const laid = shown.map((ring, i) => {
    const [r, band] = [radii[i], bands[i]];
    /** Degrees for each pixel along this ring. */
    const k = 180 / Math.PI / r;
    const bubble = Math.min(34, band - 4);
    /** The next thing is a little bigger, with a light around it. */
    const big = Math.min(bubble * 1.2, band + 2);
    const font = (band >= 40 ? 13.5 : band >= 34 ? 12.5 : 11.5) * lettering.bodyScale;
    const each = font * 0.56;
    const dots = dotsOf(ring);
    // Not further than just before the hand, or it would seem to be now.
    const last = 1 - ((bubble / 2 + 3) * k) / 360;
    const at = beside(dots.map((d) => d.away / 720), ((bubble + 2) * k) / 360).map((p) => now + Math.min(p, last) * 360);
    return {
      ring, r, k, tint: jewelOf(accents[areaOf(ring)].fill, mode), band, bubble, big, font, dots: dots.map((dot, n) => {
        const from = at[n] + ((dot === next ? big : bubble) / 2 + 3) * k;
        const to = (at[n + 1] ?? now + 360) - ((dots[n + 1] === next ? big : bubble) / 2 + 3) * k;
        const lines = fold(dot.slot.title, Math.min((to - from) / k, r * 2.6), each, band >= 2.1 * font ? 2 : 1);
        const wides = lines.map((l) => l.length * each * k);
        const wide = Math.max(0, ...wides);
        const down = low(from, wide);
        return { dot, at: at[n], wide, words: lines.map((text, l) => {
          // Two lines lie on both sides of the middle of the ring. In the lower half the first one is on the inside.
          const off = lines.length > 1 ? (l ? -0.56 : 0.56) * font : 0;
          const end = 25;
          return { text, id: `${ring}${n}${l}`, d: down ? bend(from + wides[l], from - end, r + font * 0.35 - off, middle) : bend(from, from + wides[l] + end, r - font * 0.35 + off, middle) };
        }) };
      }),
    };
  });
  const words = laid.flatMap((l) => l.dots.flatMap((d) => d.words.map((w) => ({ ...w, font: l.font }))));
  const us = laid.find((l) => l.ring === 'us');
  const badge = us && pending ? { ...pending, r: us.r, wide: pending.label.length * 7.2 + 22, at: 0 } : null;
  if (us && badge) badge.at = freeSpot([...us.dots.map((d) => ({ from: (d.at % 360) - (us.bubble / 2) * us.k, to: (d.at % 360) + (us.bubble / 2 + 3) * us.k + d.wide })), { from: now - 4, to: now + 4 }], badge.wide * us.k);
  // Its name on each ring, just behind the hand: that is the furthest away, so there is the most room.
  const titles = onAdd ? laid.flatMap((l) => {
    const text = l.dots.length ? names[l.ring] : `${names[l.ring]}: tap to add`;
    const wide = text.length * 6.4 * l.k;
    const taken = [...l.dots.map((d) => ({ from: d.at - (l.big / 2) * l.k, to: d.at + (l.big / 2 + 4) * l.k + d.wide })), { from: now - 3, to: now + 3 }, ...(l.ring === 'us' && badge ? [{ from: badge.at - (badge.wide / 2) * l.k, to: badge.at + (badge.wide / 2) * l.k }] : [])];
    const clear = (at: number) => !taken.some((t) => [-720, -360, 0, 360].some((k) => t.from + k < at + wide + 2 && t.to + k > at - 2));
    const at = Array.from({ length: 70 }, (_, i) => now - wide - 6 - i * 5).find(clear);
    if (at === undefined) return [];
    const from = ((at % 360) + 360) % 360;
    return [{ text, id: `name${l.ring}`, color: l.tint.line, d: low(from, wide) ? bend(from + wide, from - 25, l.r + 4, middle) : bend(from, from + wide + 25, l.r - 4, middle) }];
  }) : [];
  const touch = (e: GestureResponderEvent) => {
    const at = e.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const place = placeAt(at.locationX ?? at.offsetX ?? 0, at.locationY ?? at.offsetY ?? 0, { size, radii, bands, now: minute });
    if (place) { tick(); onAdd!(shown[place.ring], addDays(today(), place.day), place.minute); }
  };
  const put = (degrees: number, r: number, wide: number, tall: number) => { const [x, y] = onRing(degrees, r, middle); return { position: 'absolute' as const, left: x - wide / 2, top: y - tall / 2, width: wide, height: tall }; };
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={middle} cy={middle} r={middle} fill="#0B0920" />
        {Array.from({ length: 60 }, (_, i) => (i % 5 ? <Line key={i} {...hand(i * 6, middle - 4, middle - 2)} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1} /> : null))}
        {Array.from({ length: 12 }, (_, i) => { const [x, y] = onRing((i + 1) * 30, middle - 9, middle); return <SvgText key={i} x={x} y={y + 4} fontSize={i % 3 === 2 ? 12.5 : 10.5} fontFamily={i % 3 === 2 ? lettering.strong : lettering.body} fill="#FFFFFF" fillOpacity={i % 3 === 2 ? 1 : 0.7} textAnchor="middle">{i + 1}</SvgText>; })}
        {laid.map((l) => <Circle key={l.ring} cx={middle} cy={middle} r={l.r} fill="none" stroke={l.tint.ring} strokeWidth={l.band} />)}
        {/* A fine line around each says whose it is. */}
        {laid.map((l) => <Circle key={l.ring} cx={middle} cy={middle} r={l.r + l.band / 2 - 0.6} fill="none" stroke={l.tint.line} strokeOpacity={0.8} strokeWidth={1.2} />)}
        {laid.map((l) => { const d = l.dots.find((x) => x.dot === next); return d && d.at - now > 1 ? <Path key={l.ring} testID="way" d={bend(now, d.at, l.r, middle)} fill="none" stroke={l.tint.line} strokeOpacity={0.38} strokeWidth={l.band} /> : null; })}
        <Path d={spiral(inner - 5, middle)} fill="none" stroke={onBackground(accents.home.strong, 'dark')} strokeOpacity={0.2} strokeWidth={1.4} strokeLinecap="round" />
      </Svg>
      {us && badge ? <Animated.View testID="pulse" aria-hidden style={[{ position: 'absolute', left: middle - us.r - us.band / 2, top: middle - us.r - us.band / 2, width: 2 * us.r + us.band, height: 2 * us.r + us.band, borderRadius: us.r + us.band, borderWidth: us.band, borderColor: `${us.tint.line}47`, pointerEvents: 'none' }, breath]} /> : null}
      {/* A drawing of its own for every arrangement: on Android, words stay where they were when only their line moves. */}
      <Svg key={[...words, ...titles].map((w) => w.d + w.text).join()} width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
        <Defs>{[...words, ...titles].map((w) => <Path key={w.id} id={w.id} d={w.d} />)}</Defs>
        {titles.map((w) => <SvgText key={w.id} fontSize={11.5} fontFamily={lettering.strong} fill={w.color}><TextPath href={`#${w.id}`}>{w.text}</TextPath></SvgText>)}
        {words.map((w) => <SvgText key={w.id} fontSize={w.font} fontFamily={lettering.strong} fill="#FFFFFF"><TextPath href={`#${w.id}`}>{w.text}</TextPath></SvgText>)}
      </Svg>
      <Svg width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
        <Line {...hand(time.minute, inner, middle - 16)} stroke="#FFFFFF" strokeOpacity={0.42} strokeWidth={1.6} strokeLinecap="round" />
        <G>
          <Line {...hand(time.hour, inner - 2, outer)} stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" />
          {laid.map((l) => { const [cx, cy] = onRing(time.hour, l.r, middle); return <Circle key={l.ring} cx={cx} cy={cy} r={4} fill="#FFFFFF" />; })}
        </G>
      </Svg>
      {/* Under everything that can be tapped itself. */}
      {onAdd ? <Pressable testID="touch" accessibilityRole="button" accessibilityLabel="Add to your day" onPress={touch} style={{ position: 'absolute', width: size, height: size, borderRadius: middle }} /> : null}
      <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.middle, { left: middle - inner, top: middle - inner, width: 2 * inner, height: 2 * inner, borderRadius: inner }]}>
        <T strong size={Math.min(26, inner * 0.56)} color="#FFFFFF" allowFontScaling={false}>{toTime(minute)}</T>
        <T size={9.5} color="#FFFFFF" allowFontScaling={false} numberOfLines={1} style={{ letterSpacing: 1.2, textAlign: 'center', opacity: 0.75, marginTop: -3 }}>{says}</T>
      </Press>
      {laid.flatMap((l) => l.dots.map((d) => { const up = d.dot === next; const wide = up ? l.big : l.bubble; return (
        <Press key={d.dot.day + d.dot.slot.id} accessibilityRole="button" accessibilityLabel={`${d.dot.day ? 'Tomorrow ' : ''}${toTime(d.dot.slot.from)} ${d.dot.slot.title}, ${names[l.ring]}${up ? ', next' : ''}`} hitSlop={8} onPress={() => onDot(d.dot)}
          style={[put(d.at, l.r, wide, wide), styles.dot, up ? { backgroundColor: l.tint.ink, boxShadow: `0 0 12px 2px ${l.tint.line}` } : { backgroundColor: '#0D0A1C', borderWidth: 1.2, borderColor: l.tint.line }, d.dot.day === 1 && !up && styles.tomorrow]}>
          <Icon name={signOf({ title: d.dot.slot.title, source: { kind: kindOf[d.dot.slot.kind] } as never })} size={wide * 0.56} color={up ? '#120B24' : l.tint.ink} />
        </Press>
      ); }))}
      {badge ? (
        <Press accessibilityRole="button" accessibilityLabel={`Us: ${badge.label}`} hitSlop={10} onPress={() => { tick(); router.push(badge.href); }}
          style={[put(badge.at, badge.r, badge.wide, 24), styles.badge, { backgroundColor: us!.tint.ink }]}>
          <T kind="small" strong size={12.5} color="#14091F" numberOfLines={1} allowFontScaling={false}>{badge.label}</T>
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  dot: { borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  /** So that it is clear which ones are today. */
  tomorrow: { borderStyle: 'dashed' },
  badge: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36, paddingHorizontal: 8, borderRadius: 18, borderWidth: 1.5 },
  key: { width: 10, height: 10, borderRadius: 6, borderWidth: 2 },
});
