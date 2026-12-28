import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { onBackground, space } from '@/theme';
import { kindOf } from './arch';
import { toTime, type Slot } from './plan';
import { ahead, bend, cut, degreesOf, freeSpot, low, nextOf, onRing, ringOf, rings, sizes, type Dot, type Ring } from './rings';
import { beside } from './sky';
import { SlotSheet } from './slot-sheet';
import { useDay, type Day } from './use-day';

const letters = 11.5;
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

/** The next twelve hours on a clock with a ring for each part of life. The white hand is now, and what is still to come lies at its time. */
export function Rings({ all, onOpen }: { all: Day; onOpen: () => void }) {
  const { me, couple, settings } = useCouple();
  const { change } = useSettings();
  const { accents, pad } = useLook();
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState<Dot | null>(null);
  const day = today();
  const tomorrow = useDay(addDays(day, 1));
  const pending = usePending();
  const mine: Ring[] = rings.filter((r) => (r !== 'us' || couple) && (r !== 'business' || settings.business));
  const off = settings.style.rings ?? [];
  const seen = mine.filter((r) => !off.includes(r));
  // There is always one left.
  const shown = seen.length ? seen : mine.slice(0, 1);
  const { dots, later, laterDay } = ahead(all.slots, tomorrow.slots, all.minute ?? 0);
  const on = (ring: Ring) => ({ slot }: { slot: Slot }) => ringOf(slot, me.id, couple) === ring;
  const next = nextOf(dots.filter((d) => shown.some((r) => on(r)(d))));
  const rest = later.filter((slot) => shown.some((r) => on(r)({ slot })));
  const names: Record<Ring, string> = { me: 'Me', us: 'Us', household: 'Household', business: 'Business' };
  const toggle = (ring: Ring) => { tick(); void change({ style: { ...settings.style, rings: shown.includes(ring) ? [...mine.filter((r) => !shown.includes(r)), ring] : mine.filter((r) => !shown.includes(r) && r !== ring) } }); };
  const show = (dot: Dot) => { tick(); const known = (dot.day ? tomorrow : all).entries.get(dot.slot.id); if (known) known.open(); else setOpen(dot); };
  return (
    <View style={{ gap: space.s }}>
      {/* As wide as the card allows, because there are words on it. */}
      <View testID="rings" style={{ marginHorizontal: 6 - pad, alignItems: 'center', minHeight: width || 280 }} onLayout={(e) => setWidth(Math.min(440, Math.floor(e.nativeEvent.layout.width)))}>
        {width ? <Dial size={width} shown={shown} names={names} dotsOf={(r) => dots.filter(on(r))} next={next} minute={all.minute ?? 0} pending={shown.includes('us') ? pending : null} onDot={show} onMiddle={onOpen} /> : null}
      </View>
      {rest.length ? <T kind="small" size={13} numberOfLines={2} style={{ textAlign: 'center' }}>{`${laterDay ? 'Tomorrow' : 'Later today'}: ${rest.slice(0, 4).map((s) => `${s.title} at ${toTime(s.from)}`).join(', ')}${rest.length > 4 ? ` and ${rest.length - 4} more` : ''}`}</T> : null}
      <View style={styles.legend}>
        {mine.map((ring) => {
          const here = shown.includes(ring);
          return (
            <Press key={ring} accessibilityRole="switch" accessibilityLabel={`${names[ring]} ring`} accessibilityState={{ checked: here }} aria-checked={here} disabled={here && shown.length === 1} hitSlop={4} onPress={() => toggle(ring)}
              style={[styles.chip, { backgroundColor: here ? accents[ring].soft : undefined, borderColor: accents[ring].soft }]}>
              <View style={[styles.key, { borderColor: accents[ring].strong, backgroundColor: here ? accents[ring].strong : undefined }]} />
              <T kind="small" size={12.5} strong={here} color={here ? accents[ring].strong : undefined}>{names[ring]}</T>
            </Press>
          );
        })}
      </View>
      {open ? <SlotSheet key={open.slot.id} slot={open.slot} day={addDays(day, open.day)} all={open.day ? tomorrow : all} onClose={() => setOpen(null)} /> : null}
      {all.sheets}{tomorrow.sheets}
    </View>
  );
}

function Dial({ size, shown, names, dotsOf, next, minute, pending, onDot, onMiddle }: {
  size: number; shown: Ring[]; names: Record<Ring, string>; dotsOf: (ring: Ring) => Dot[]; /** Lights up, with the way from now to it. */ next?: Dot; minute: number; pending: { label: string; href: Href } | null; onDot: (dot: Dot) => void; onMiddle: () => void;
}) {
  const { accents, lettering } = useLook();
  const time = hands(useNow(false));
  const breath = useBreath();
  const middle = size / 2;
  const { band, radii, outer, inner } = sizes(shown.length, size);
  const now = degreesOf(minute);
  const bubble = Math.min(25, band - 3);
  /** The next thing is a little bigger, with a light around it. */
  const big = Math.min(bubble * 1.24, band + 2);
  const each = letters * lettering.bodyScale * 0.56;
  const hand = (degrees: number, from: number, to: number) => { const [[x1, y1], [x2, y2]] = [onRing(degrees, from, middle), onRing(degrees, to, middle)]; return { x1, y1, x2, y2 }; };
  const laid = shown.map((ring, i) => {
    const r = radii[i];
    /** Degrees for each pixel along this ring. */
    const k = 180 / Math.PI / r;
    const dots = dotsOf(ring);
    // Not further than just before the hand, or it would seem to be now.
    const last = 1 - ((bubble / 2 + 3) * k) / 360;
    const at = beside(dots.map((d) => d.away / 720), ((bubble + 2) * k) / 360).map((p) => now + Math.min(p, last) * 360);
    return {
      ring, r, k, dots: dots.map((dot, n) => {
        const from = at[n] + ((dot === next ? big : bubble) / 2 + 3) * k;
        const to = (at[n + 1] ?? now + 360) - (bubble / 2 + 3) * k;
        const text = cut(dot.slot.title, Math.min((to - from) / k, r * 2.6), each);
        const wide = text.length * each * k;
        return { dot, at: at[n], text, from, wide, down: low(from, wide) };
      }),
    };
  });
  const us = laid.find((l) => l.ring === 'us');
  const badge = us && pending ? { ...pending, r: us.r, wide: pending.label.length * 7.2 + 22, at: 0 } : null;
  if (us && badge) badge.at = freeSpot([...us.dots.map((d) => ({ from: (d.at % 360) - (bubble / 2) * us.k, to: (d.at % 360) + (bubble / 2 + 3) * us.k + d.wide })), { from: now - 4, to: now + 4 }], badge.wide * us.k);
  const put = (degrees: number, r: number, wide: number, tall: number) => { const [x, y] = onRing(degrees, r, middle); return { position: 'absolute' as const, left: x - wide / 2, top: y - tall / 2, width: wide, height: tall }; };
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={middle} cy={middle} r={middle} fill="#0B0920" />
        {Array.from({ length: 60 }, (_, i) => (i % 5 ? <Line key={i} {...hand(i * 6, middle - 4, middle - 2)} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1} /> : null))}
        {Array.from({ length: 12 }, (_, i) => { const [x, y] = onRing((i + 1) * 30, middle - 11, middle); return <SvgText key={i} x={x} y={y + 4} fontSize={i % 3 === 2 ? 13 : 11} fontFamily={i % 3 === 2 ? lettering.strong : lettering.body} fill="#FFFFFF" fillOpacity={i % 3 === 2 ? 1 : 0.7} textAnchor="middle">{i + 1}</SvgText>; })}
        {laid.map((l) => <Circle key={l.ring} cx={middle} cy={middle} r={l.r} fill="none" stroke={accents[l.ring].fill} strokeOpacity={l.ring === 'us' && badge ? 0.4 : 0.78} strokeWidth={band} />)}
        {laid.map((l) => { const d = l.dots.find((x) => x.dot === next); return d && d.at - now > 1 ? <Path key={l.ring} testID="way" d={bend(now, d.at, l.r, middle)} fill="none" stroke={onBackground(accents[l.ring].strong, 'dark')} strokeOpacity={0.42} strokeWidth={band} /> : null; })}
        <Path d={spiral(inner - 5, middle)} fill="none" stroke={onBackground(accents.home.strong, 'dark')} strokeOpacity={0.2} strokeWidth={1.4} strokeLinecap="round" />
      </Svg>
      {us && badge ? <Animated.View testID="pulse" aria-hidden style={[{ position: 'absolute', left: middle - us.r - band / 2, top: middle - us.r - band / 2, width: 2 * us.r + band, height: 2 * us.r + band, borderRadius: us.r + band, borderWidth: band, borderColor: accents.us.fill, pointerEvents: 'none' }, breath]} /> : null}
      <Svg width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
        <Defs>
          {laid.flatMap((l) => l.dots.map((d, i) => <Path key={l.ring + i} id={`${l.ring}${i}`} d={d.down ? bend(d.from + d.wide, d.from - 25, l.r + 4, middle) : bend(d.from, d.from + d.wide + 25, l.r - 4, middle)} />))}
        </Defs>
        {laid.flatMap((l) => l.dots.map((d, i) => (d.text ? <SvgText key={l.ring + i} fontSize={letters * lettering.bodyScale} fontFamily={lettering.strong} fill="#FFFFFF"><TextPath href={`#${l.ring}${i}`}>{d.text}</TextPath></SvgText> : null)))}
        <Line {...hand(time.minute, inner, middle - 20)} stroke="#FFFFFF" strokeOpacity={0.42} strokeWidth={1.6} strokeLinecap="round" />
        <G>
          <Line {...hand(time.hour, inner - 2, outer)} stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" />
          {laid.map((l) => { const [cx, cy] = onRing(time.hour, l.r, middle); return <Circle key={l.ring} cx={cx} cy={cy} r={4} fill="#FFFFFF" />; })}
        </G>
      </Svg>
      <Press accessibilityRole="button" accessibilityLabel="Unfold today" onPress={onMiddle} style={[styles.middle, { left: middle - inner, top: middle - inner, width: 2 * inner, height: 2 * inner, borderRadius: inner }]}>
        <T strong size={Math.min(26, inner * 0.56)} color="#FFFFFF" allowFontScaling={false}>{toTime(minute)}</T>
        <T size={9.5} color="#FFFFFF" allowFontScaling={false} style={{ letterSpacing: 1.6, opacity: 0.75, marginTop: -3 }}>TODAY</T>
      </Press>
      {laid.flatMap((l) => l.dots.map((d) => { const up = d.dot === next; const wide = up ? big : bubble; const light = onBackground(accents[l.ring].strong, 'dark'); return (
        <Press key={d.dot.day + d.dot.slot.id} accessibilityRole="button" accessibilityLabel={`${d.dot.day ? 'Tomorrow ' : ''}${toTime(d.dot.slot.from)} ${d.dot.slot.title}, ${names[l.ring]}${up ? ', next' : ''}`} hitSlop={8} onPress={() => onDot(d.dot)}
          style={[put(d.at, l.r, wide, wide), styles.dot, d.dot.day === 1 && styles.tomorrow, up && { boxShadow: `0 0 0 3px ${light}, 0 0 14px 5px ${light}` }]}>
          <Icon name={signOf({ title: d.dot.slot.title, source: { kind: kindOf[d.dot.slot.kind] } as never })} size={wide * 0.58} color="#000000" />
        </Press>
      ); }))}
      {badge ? (
        <Press accessibilityRole="button" accessibilityLabel={`Us: ${badge.label}`} hitSlop={10} onPress={() => { tick(); router.push(badge.href); }}
          style={[put(badge.at, badge.r, badge.wide, 24), styles.badge, { backgroundColor: onBackground(accents.us.strong, 'dark') }]}>
          <T kind="small" strong size={12.5} color="#14091F" numberOfLines={1} allowFontScaling={false}>{badge.label}</T>
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  dot: { borderRadius: 99, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  /** A little darker, so that it is clear which ones are today. */
  tomorrow: { backgroundColor: '#C4BCE8' },
  badge: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36, paddingHorizontal: 8, borderRadius: 18, borderWidth: 1.5 },
  key: { width: 10, height: 10, borderRadius: 6, borderWidth: 2 },
});
