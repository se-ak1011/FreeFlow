import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, Path, Text as SvgText, TextPath } from 'react-native-svg';
import { useBreath } from '@/components/badge';
import { Press } from '@/components/motion';
import { Icon, T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { hands } from '@/features/clock/dial';
import { useSilent } from '@/features/reminders/store';
import { clearWatch, useNow } from '@/features/clock/store';
import { Counted, useClockPress } from '@/features/clock/watch';
import { useBridges, useCheckIns, useSubmissions, useSuggestions } from '@/features/dashboard/data';
import { bridgeStage } from '@/features/us/bridge';
import { ideaStage } from '@/features/us/ideas';
import { checkInStatus, stageOf } from '@/features/us/status';
import { tick } from '@/lib/haptics';
import type { Moment } from './now';
import { toTime } from './plan';
import { bend, beside, degreesOf, fold, freeSpot, letter, low, onRing, halfOf, lanesOf, ringOf, ringsFor, round, type Ring } from './rings';
import { said, sign } from './track';

const titles: Record<Ring, string> = { me: 'Me', us: 'Us', household: 'Household', business: 'Business' };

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

/** The next twelve hours on a clock with a ring for each part of life. The long line is now, and what is still to come lies at its time with its name. */
export function RingClock({ of, size, clock }: { of: Moment; size: number; /** The timer that is running, and what holding it opens. */ clock: { says: string; open: () => void } }) {
  const { accents, colors, lettering, mode } = useLook();
  const { me, couple, settings } = useCouple();
  const time = hands(useNow(false));
  const count = useClockPress();
  const breath = useBreath();
  const [waits, silent] = [usePending(), useSilent()];
  const { minute } = of;
  const mine = ringsFor(couple, settings.business && Boolean(settings.style.workRing));
  const chosen = mine.filter((r) => of.shown.includes(r));
  const shown = chosen.length ? chosen : mine;
  const pending = shown.includes('us') && !silent ? waits : null;
  const middle = size / 2;
  const { lanes, outer, inner } = lanesOf(shown, size, minute);
  const now = degreesOf(minute);
  const next = of.pick ? undefined : of.about;
  /** From so near on, a fine line leads from now to what is next. */
  const near = 45;
  const large = (key: string) => key === (of.pick ?? next?.key);
  const isNext = (part: { key: string }) => part.key === next?.key;
  /** Ticked off: small, and without its name. */
  const over = ({ dot }: { dot: Moment['ring'][number]['dot'] }) => dot.past === 'done';
  const hand = (degrees: number, from: number, to: number) => { const [[x1, y1], [x2, y2]] = [onRing(degrees, from, middle), onRing(degrees, to, middle)]; return { x1, y1, x2, y2 }; };
  const laid = lanes.map(({ key: lane, ring, half, lit, r, band }) => {
    const parts = of.ring.filter((p) => ringOf(p.dot.slot, me.id, couple) === ring && (half === undefined || halfOf(p.dot) === half));
    /** Degrees for each pixel along this ring. */
    const k = 180 / Math.PI / r;
    const bubble = Math.min(34, band - (half === undefined ? 4 : 1.5));
    /** What it is about now is a little bigger. */
    const big = Math.min(bubble * 1.2, band + (half === undefined ? 2 : 5));
    const wideOf = (part: Moment['ring'][number]) => (large(part.key) ? big : over(part) ? bubble * (half === undefined ? 0.62 : 0.72) : bubble);
    const full = (band >= 34 ? 12.5 : 11.5) * lettering.bodyScale;
    // Not further than just before the hand, or it would seem to be now.
    const last = 1 - ((bubble / 2 + 3) * k) / 360;
    const at = beside(parts.map((p) => p.dot.away / round), ((bubble + 2) * k) / 360).map((p) => now + Math.min(p, last) * 360);
    return {
      lane, half, lit, ring, r, k, band, bubble, big, accent: accents[ring], dots: parts.map((part, n) => {
        const from = at[n] + (wideOf(part) / 2 + 3) * k;
        const to = (at[n + 1] ?? now + 360) - ((parts[n + 1] ? wideOf(parts[n + 1]) : bubble) / 2 + 3) * k;
        const { title } = part.dot.slot;
        const wide_ = letter(title);
        const named = (font: number) => ({ font, each: font * wide_, lines: over(part) && !large(part.key) ? [] : fold(title, Math.min((to - from) / k, r * 2.6), font * wide_, half === undefined && band >= 2.1 * font ? 2 : 1) });
        // Rather a little smaller than cut off.
        const sizes_ = [0, 1, 2, 3, 4, 5, 6, 7].map((half) => named(full - (half / 2) * lettering.bodyScale));
        const { font, each, lines } = sizes_.find((s) => s.lines.join(' ') === title) ?? sizes_[0];
        // A few letters say less than the sign does.
        if (lines.length === 1 && lines[0] !== title && lines[0].length < 6) lines.pop();
        const wides = lines.map((l) => l.length * each * k);
        const wide = Math.max(0, ...wides);
        const down = low(from, wide);
        return { part, at: at[n], size: wideOf(part), wide, font, words: lines.map((text, l) => {
          // Two lines lie on both sides of the middle of the ring. In the lower half the first one is on the inside.
          const off = lines.length > 1 ? (l ? -0.56 : 0.56) * font : 0;
          const end = 25;
          return { text, dim: part.dim, color: accents[ring].word, id: `${lane}${n}${l}`, d: down ? bend(from + wides[l], from - end, r + font * 0.35 - off, middle) : bend(from, from + wides[l] + end, r - font * 0.35 + off, middle) };
        }) };
      }),
    };
  });
  const us = laid.find((l) => l.ring === 'us');
  const badge = us && pending ? { ...pending, r: us.r, wide: pending.label.length * 7.2 + 22, at: 0 } : null;
  if (us && badge) badge.at = freeSpot([...us.dots.map((d) => ({ from: (d.at % 360) - (us.bubble / 2) * us.k, to: (d.at % 360) + (us.bubble / 2 + 3) * us.k + d.wide })), { from: now - 4, to: now + 4 }], badge.wide * us.k);
  // What has no time isn't at one either: it is a number on its ring, that opens the list.
  const pills = laid.flatMap((l) => {
    // On the half of the day that it is.
    if (l.lit === false) return [];
    const count = of.anytime(l.ring).length;
    if (!count) return [];
    const says = `${count} to do`;
    const wide = says.length * 6.6 + 18;
    const taken = [...l.dots.map((d) => ({ from: (d.at % 360) - (l.bubble / 2) * l.k, to: (d.at % 360) + (l.bubble / 2 + 3) * l.k + d.wide })), { from: now - 3, to: now + 3 }];
    return [{ ring: l.ring, lane: l.lane, tall: Math.min(24, l.band), r: l.r, k: l.k, count, says, wide, at: freeSpot(taken, wide * l.k), accent: l.accent }];
  });
  // A ring with nothing on it says whose it is.
  const names = laid.filter((l) => l.lit !== false && !laid.some((o) => o.ring === l.ring && o.dots.length)).map((l) => {
    const pill = pills.find((p) => p.lane === l.lane);
    const text = titles[l.ring];
    const font = 13.5 * lettering.bodyScale;
    const wide = text.length * font * 0.58 * l.k;
    const over = [l === us ? badge : null, pill].flatMap((b) => (b ? [-360, 0].map((turn) => ({ from: b.at + turn - (b.wide / 2) * l.k, to: b.at + turn + (b.wide / 2) * l.k })) : []));
    const middleOf = freeSpot([...over, { from: now - 5, to: now + 5 }, { from: time.minute - 3, to: time.minute + 3 }], wide);
    const down = low(middleOf - wide / 2, wide);
    const [start, end] = down ? [middleOf + wide / 2, middleOf - wide / 2 - 25] : [middleOf - wide / 2, middleOf + wide / 2 + 25];
    return { text, dim: false, color: l.accent.word, font, id: `name-${l.lane}`, taken: { from: middleOf - wide / 2, to: middleOf + wide / 2 }, d: bend(start, end, l.r + (down ? 1 : -1) * font * 0.35, middle) };
  });
  // A sun and a moon say which half of the day each step is.
  const halves = laid.filter((l) => l.half !== undefined).map((l) => {
    const pill = pills.find((p) => p.lane === l.lane);
    const wide = 20 * l.k;
    const taken = [...l.dots.map((d) => ({ from: (d.at % 360) - (d.size / 2) * l.k, to: (d.at % 360) + (d.size / 2 + 3) * l.k + d.wide })), ...(pill ? [{ from: pill.at - (pill.wide / 2) * l.k, to: pill.at + (pill.wide / 2) * l.k }] : []),
      // With nothing on it, its name is there.
      ...names.filter((n) => n.id === `name-${l.lane}`).map((n) => n.taken), { from: now - 5, to: now + 5 }];
    return { ...l, wide, at: freeSpot(taken, wide) };
  });
  const words = [...laid.flatMap((l) => l.dots.flatMap((d) => d.words.map((w) => ({ ...w, font: d.font })))), ...names];
  // The hands lie on the rings, so they are in the colour of the words there.
  const line = laid[0]?.accent.word ?? colors.ink;
  /** Along its ring, so that it never lies over the next one, and never upside down. */
  const turned = (at: number) => { const a = ((at % 360) + 360) % 360; return a > 95 && a < 265 ? a - 180 : a; };
  const put = (degrees: number, r: number, wide: number, tall: number) => { const [x, y] = onRing(degrees, r, middle); return { position: 'absolute' as const, left: x - wide / 2, top: y - tall / 2, width: wide, height: tall }; };
  return (
    <View testID="day" style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={middle} cy={middle} r={middle - 0.6} fill={colors.surface} stroke={colors.line} strokeWidth={1} />
        {Array.from({ length: 60 }, (_, i) => (i % 5 ? <Line key={i} {...hand(i * 6, middle - 6, middle - 2.5)} stroke={colors.ink} strokeOpacity={0.5} strokeWidth={1.1} /> : null))}
        {Array.from({ length: 12 }, (_, i) => { const [x, y] = onRing((i + 1) * 30, middle - 9.5, middle); return <SvgText key={i} x={x} y={y + 4} fontSize={i % 3 === 2 ? 14 : 12.5} fontFamily={lettering.strong} fill={colors.ink} textAnchor="middle">{i + 1}</SvgText>; })}
        {laid.map((l) => <Circle key={l.lane} cx={middle} cy={middle} r={l.r} fill="none" stroke={l.accent.piece} strokeWidth={l.band + (l.half === undefined ? 0 : 0.6)} />)}
        {/* The half of the day that it is now comes forward: a little lighter, with its soft shadow on the other one. */}
        {laid.filter((l) => l.lit !== undefined).flatMap((l) => (l.lit
          ? [<Circle key="lit" testID={`lit ${l.half}`} cx={middle} cy={middle} r={l.r} fill="none" stroke={mode === 'dark' ? l.accent.rim : '#FFFFFF'} strokeOpacity={mode === 'dark' ? 0.24 : 0.17} strokeWidth={l.band} />]
          : [8, 6, 4, 2].map((w) => <Circle key={w} cx={middle} cy={middle} r={l.half ? l.r - l.band / 2 + w / 2 : l.r + l.band / 2 - w / 2} fill="none" stroke="#000000" strokeOpacity={mode === 'dark' ? 0.14 : 0.05} strokeWidth={w} />)))}
        {/* A fine line around each says whose it is. */}
        {laid.map((l) => <Circle key={l.lane} cx={middle} cy={middle} r={l.r + l.band / 2 - 0.6} fill="none" stroke={l.accent.edge} strokeWidth={1.1} />)}
        {laid.map((l) => { const d = l.dots.find((x) => isNext(x.part)); return d && !d.part.dot.past && d.at - now > 1 && d.at - now <= near ? <Path key={l.lane} testID="way" d={bend(now, d.at, l.r + l.band / 2 - 1.6, middle)} fill="none" stroke={accents.home.fill} strokeWidth={3} /> : null; })}
        {/* Soft, and behind the names and signs, so that it never crosses out what is on the rings. */}
        <Line testID="minutes" {...hand(time.minute, inner - 1, outer + 1)} stroke={line} strokeOpacity={0.45} strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
      {us && badge ? <Animated.View testID="pulse" aria-hidden style={[{ position: 'absolute', left: middle - us.r - us.band / 2, top: middle - us.r - us.band / 2, width: 2 * us.r + us.band, height: 2 * us.r + us.band, borderRadius: us.r + us.band, borderWidth: us.band, borderColor: `${us.accent.rim}38`, pointerEvents: 'none' }, breath]} /> : null}
      <Pressable testID="ring" accessibilityRole="button" accessibilityLabel="Open today: your schedule and to-dos" style={[StyleSheet.absoluteFill, { borderRadius: middle }]} onPress={of.today} />
      {/* Only the middle counts, or every touch next to something would. */}
      <Pressable testID="touch" accessibilityRole="button" accessibilityLabel={clock.says && !count.watch ? `Timers and alarms: ${clock.says}` : count.says} accessibilityHint="Hold it for timers and alarms" style={{ position: 'absolute', left: middle - inner, top: middle - inner, width: 2 * inner, height: 2 * inner, borderRadius: inner }} onPress={count.watch || !clock.says ? count.press : clock.open} onLongPress={clock.open} />
      {/* A drawing of its own for every arrangement: on Android, words stay where they were when only their line moves. */}
      <Svg key={words.map((w) => w.d + w.text).join()} width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>{words.map((w) => <Path key={w.id} id={w.id} d={w.d} />)}</Defs>
        {words.map((w) => <SvgText key={w.id} fontSize={w.font} fontFamily={lettering.strong} fill={w.color} fillOpacity={w.dim ? 0.3 : 1}><TextPath href={`#${w.id}`}>{w.text}</TextPath></SvgText>)}
      </Svg>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* A clock at a glance: the hour short and thick, with a fine point to what is on now. The minutes are long and soft, under the names. */}
        <Line {...hand(time.hour, inner, outer)} stroke={line} strokeOpacity={0.45} strokeWidth={1.4} strokeLinecap="round" />
        <Line testID="hour" {...hand(time.hour, inner - 1, inner + (outer - inner) * 0.58)} stroke={line} strokeWidth={6} strokeLinecap="round" />
      </Svg>
      <View pointerEvents="none" style={[styles.center, { position: 'absolute', left: middle - inner, top: middle - inner, width: 2 * inner, height: 2 * inner, borderRadius: inner }]}>
        {count.watch ? <Counted size={Math.min(26, inner * 0.56)} color={accents.home.strong} /> : null}
        <T strong size={count.watch ? 12 : Math.min(26, inner * 0.56)} color={count.watch ? colors.muted : colors.ink} allowFontScaling={false}>{toTime(minute)}</T>
        {!count.watch && clock.says ? <T testID="timer" strong size={11} color={accents.home.strong} numberOfLines={1} allowFontScaling={false}>{clock.says}</T> : null}
      </View>
      {count.watch ? (
        <Press accessibilityRole="button" accessibilityLabel="Clear the count" hitSlop={10} onPress={() => { tick(); void clearWatch(); }} style={[styles.center, { position: 'absolute', left: middle - 12, top: middle + Math.min(26, inner * 0.56) * 0.5 + 8, width: 24, height: 24 }]}>
          <Icon name="x" size={16} color={colors.muted} />
        </Press>
      ) : null}
      {halves.map((h) => <View key={h.lane} testID={`half ${h.half}`} accessible accessibilityLabel={h.half ? 'From noon on, on the outside' : 'The morning, on the inside'} pointerEvents="none" style={[put(h.at, h.r, 16, 16), styles.center, { opacity: h.lit ? 0.85 : 0.45 }]}><Icon name={h.half ? 'moon' : 'sunrise'} size={12.5} color={h.accent.word} /></View>)}
      {laid.flatMap((l) => l.dots.map(({ part, at, size: wide }) => {
        const now_ = isNext(part);
        const [ticked, waits_] = [over(part), part.dot.past === 'open'];
        const its = l.accent;
        return (
          <Press key={`${part.key}${now_}`} testID="piece" accessibilityRole="button" accessibilityLabel={said(part, now_)} accessibilityState={{ selected: part.lit }} hitSlop={8} onPress={() => of.look(part.lit ? null : part.key)}
            style={[put(at, l.r, wide, wide), styles.center, { borderRadius: 99, borderWidth: part.lit ? 2 : now_ && its.bold ? 2.5 : waits_ ? 1.8 : 1.2, backgroundColor: now_ ? accents.home.fill : accents.home.page, borderColor: part.lit ? colors.ink : now_ ? (its.bold ? '#FFFFFF' : accents.home.fill) : waits_ ? accents.home.fill : its.rim, opacity: part.dim ? 0.35 : 1 }, part.dot.day === 1 && !now_ && styles.tomorrow]}>
            <Icon name={ticked ? 'check' : sign(part)} size={wide * (ticked ? 0.66 : 0.54)} color={now_ ? accents.home.on : waits_ ? accents.home.strong : its.strong} />
          </Press>
        );
      }))}
      {pills.map((p) => (
        <View key={p.ring} style={[put(p.at, p.r, p.wide, p.tall), { transform: [{ rotate: `${turned(p.at)}deg` }] }]}>
          <Press testID={`any ${p.ring}`} accessibilityRole="button" accessibilityLabel={`${titles[p.ring]}: ${p.count} to do, without a time`} hitSlop={10} onPress={() => of.list(p.ring)}
            style={[styles.center, { height: p.tall, borderRadius: 12, borderWidth: 1.1, borderColor: p.accent.rim, backgroundColor: accents.home.page }]}>
            <T kind="small" strong size={12} color={p.accent.strong} numberOfLines={1} allowFontScaling={false}>{p.says}</T>
          </Press>
        </View>
      ))}
      {badge ? (
        <Press accessibilityRole="button" accessibilityLabel={`Us: ${badge.label}`} hitSlop={10} onPress={() => { tick(); router.push(badge.href); }}
          style={[put(badge.at, badge.r, badge.wide, 24), styles.center, { borderRadius: 12, backgroundColor: accents.home.fill }]}>
          <T kind="small" strong size={12.5} color={accents.home.on} numberOfLines={1} allowFontScaling={false}>{badge.label}</T>
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', borderStyle: 'solid' },
  /** So that it is clear which ones are today. */
  tomorrow: { borderStyle: 'dashed' },
});
