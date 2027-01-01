import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { Icon, T, useLook, type IconName } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { useHeld } from './held';
import { useTones, type Tone, type Tones } from './colours';
import { angleTo, apart, between, curve, energy, inFront, join, mod, nearest, placed, point, quietSpot, radiusOf, silk, slice, type Groups, type Spot } from './round';

export interface Ring { id: string; label: string; tone: Tone; /** Under its clock while it is small. */ note?: string }
/** Something on one or more rings. */
export interface Mark {
  id: string; rings: string[]; icon: IconName; /** Its piece of the ring. */ from: number; to: number; /** Where its sign is. */ at: number;
  thick?: number; /** Over, or done. */ past?: boolean; /** Lighter, such as sleep. */ still?: boolean; /** Waits for an answer. */ asks?: boolean;
  /** The first one to come. */ next?: boolean; /** Going on now. */ on?: boolean; /** It stays where it is. */ fixed?: boolean;
}
/** What is around the rings: a clock with its hours, or parts such as the days of a month. */
export type Face = { is: 'clock'; hour: number; /** The quarters of this hour too. */ close?: boolean } | { is: 'parts'; count: number; on: number; label: (part: number) => string } | { is: 'none' };

interface Props {
  width: number; height: number; /** From the inside out. */ rings: Ring[]; groups: Groups; marks: Mark[]; face: Face;
  /** Where the gold hand is. None without one. */ hand: number | null; /** Where it is now, when someone looks at another time. */ now?: number | null;
  /** Whose things are in the middle. A press on the ring of someone else asks for theirs, with `onSee`. */ seen?: string; onSee?: (ring: string) => void;
  /** When those in front are free. */ free?: [number, number][];
  /** A place someone touched to put something there. */ adding?: { ring: string; at: number } | null;
  /** How much of an hour is left on the timer, in degrees. */ timer?: number;
  /** In the middle of the large one, which has this much room. */ middle: (room: number) => ReactNode; says: string;
  onTurn?: (by: number, to: number, state: 'move' | 'end') => void; onRing?: (ring: string, at: number) => void; onMark: (id: string) => void;
  /** `done`: it was let go there. */ onMove?: (id: string, to: number, done: boolean) => void; onAdding?: (to: number) => void; onMiddle?: () => void;
  /** The minutes someone draws in the middle. */ onMinutes?: (minutes: number | null, done: boolean) => void; onGroups: (groups: Groups) => void; onStep?: (by: 1 | -1) => void;
}

const pad = 24;
const calmSpring = { damping: 17, stiffness: 140 };

/** One ring of threads. It is drawn for where it will be, and glides there from where it was. */
const Silk = memo(function Silk({ spot, big, tone, seed, pieces, tones, held, finger, still }: {
  spot: Spot; big: boolean; tone: Tone; seed: number; pieces: Pick<Mark, 'from' | 'to' | 'thick' | 'past' | 'still'>[]; tones: Tones; /** In someone's hand. */ held: boolean; finger: SharedValue<{ x: number; y: number }>; still: boolean;
}) {
  const size = (spot.r + pad) * 2;
  const middle = size / 2;
  const [x, y, scale, drift] = [useSharedValue(spot.x), useSharedValue(spot.y), useSharedValue(1), useSharedValue(0)];
  const before = useRef({ r: spot.r, held: false });
  useLayoutEffect(() => {
    const was = before.current;
    before.current = { r: spot.r, held };
    if (held) { scale.set(still ? 0.62 : withSpring(0.62, calmSpring)); return; }
    if (was.held) { x.set(finger.get().x); y.set(finger.get().y); scale.set((0.62 * was.r) / spot.r); }
    else if (was.r !== spot.r) scale.set((scale.get() * was.r) / spot.r);
    const to = (v: number) => (still ? v : withSpring(v, calmSpring));
    x.set(to(spot.x)); y.set(to(spot.y)); scale.set(to(1));
  }, [spot.x, spot.y, spot.r, held, still, x, y, scale, finger]);
  // The quiet threads drift around, so slowly that it is only alive.
  useEffect(() => {
    if (still) { cancelAnimation(drift); drift.set(0); return; }
    drift.set(withRepeat(withTiming(360, { duration: 90_000, easing: Easing.linear }), -1));
    return () => cancelAnimation(drift);
  }, [still, drift]);
  const place = useAnimatedStyle(() => { const f = finger.get(); return { transform: [{ translateX: (held ? f.x : x.get()) - middle }, { translateY: (held ? f.y : y.get()) - middle }, { scale: scale.get() }] }; });
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${drift.get()}deg` }] }));
  const { mode } = useLook();
  // Two rings of threads that turn against each other, so that there is always something running through it.
  const back = useAnimatedStyle(() => ({ transform: [{ rotate: `${-2 * drift.get()}deg` }] }));
  const quiet = useMemo(() => [energy(spot.r, middle, big, seed, 5), energy(spot.r, middle, big, seed + 2, 7)], [spot.r, middle, big, seed]);
  const layers = useMemo(() => {
    const all = pieces.map((p) => ({ paths: silk(spot.r, middle, big, seed, p.from, p.to, p.thick), kind: p.past ? 0 : p.still ? 1 : 2 }));
    return [0, 1, 2].map((kind) => tones[tone].threads.map((_, i) => all.filter((a) => a.kind === kind).map((a) => a.paths[i]).join('')));
  }, [pieces, spot.r, middle, big, seed, tones, tone]);
  const line = big ? 1.2 : 1;
  return (
    <Animated.View pointerEvents="none" style={[styles.at, { width: size, height: size }, place]}>
      {quiet.map((paths, k) => (
        <Animated.View key={k} style={[StyleSheet.absoluteFill, k ? back : spin]}>
          <Svg width={size} height={size}>{paths.map((d, i) => <Path key={i} d={d} fill="none" stroke={tones[tone].threads[i]} strokeOpacity={mode === 'dark' ? 0.58 : 0.62} strokeWidth={big ? 1 : 0.8} />)}</Svg>
        </Animated.View>
      ))}
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        {layers.flatMap((paths, kind) => paths.map((d, i) => (d ? <Path key={`${kind}${i}`} d={d} fill="none" stroke={tones[tone].threads[i]} strokeOpacity={[0.3, 0.55, 0.95][kind]} strokeWidth={line} strokeLinecap="round" /> : null)))}
      </Svg>
    </Animated.View>
  );
});

/** The hours around the rings, or the days. It can be read without the hand. */
const Around = memo(function Around({ spot, big, face, tones, family }: { spot: Spot; big: boolean; face: Face; tones: Tones; family: string }) {
  if (face.is === 'none') return null;
  const line = (at: number, a: number, b: number) => { const [[p, q], [r, s]] = [point(spot, spot.r + a, at), point(spot, spot.r + b, at)]; return `M${p.toFixed(1)} ${q.toFixed(1)}L${r.toFixed(1)} ${s.toFixed(1)}`; };
  const word = (key: string, text: string, at: number, far: number, size: number, color: string) => { const [x, y] = point(spot, spot.r + far, at); return <SvgText key={key} x={x} y={y + size * 0.35} fontSize={size} fontFamily={family} fill={color} textAnchor="middle">{text}</SvgText>; };
  if (face.is === 'parts') {
    const at = (i: number) => ((i + 0.5) * 360) / face.count;
    const all = Array.from({ length: face.count }, (_, i) => i);
    return (
      <>
        <Path d={all.filter((i) => i !== face.on).map((i) => line(at(i), big ? 12 : 7, big ? (face.label(i) ? 18 : 15) : 10)).join('')} stroke={tones.muted} strokeWidth={big ? 1.3 : 1} />
        <Path d={line(at(face.on), big ? 12 : 7, big ? 19 : 11)} stroke={tones.line} strokeWidth={2} />
        {big ? all.filter((i) => face.label(i)).map((i) => word(String(i), face.label(i), at(i), 30, i === face.on ? 18 : 15, i === face.on ? tones.line : tones.ink)) : null}
      </>
    );
  }
  if (!big) return <Path d={Array.from({ length: 12 }, (_, h) => line(h * 30, 7, h % 3 ? 9.5 : 12)).join('')} stroke={tones.muted} strokeWidth={1.2} />;
  const each = (test: (m: number) => boolean) => Array.from({ length: 144 }, (_, i) => i * 5).filter((m) => m < 720 && test(m)).map((m) => line(m / 2, 12, m % 60 === 0 ? 20 : m % 15 === 0 ? 17 : 14.5)).join('');
  const here = (m: number) => Math.floor(m / 60) === face.hour;
  return (
    <>
      <Path d={each((m) => m % 60 !== 0 && !here(m))} stroke={tones.muted} strokeOpacity={0.7} strokeWidth={1} />
      <Path d={each((m) => m % 60 !== 0 && here(m))} stroke={tones.line} strokeWidth={1.3} />
      <Path d={each((m) => m % 60 === 0)} stroke={tones.ink} strokeWidth={2} />
      {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => { const near = h % 12 === face.hour || h % 12 === (face.hour + 1) % 12; return word(String(h), String(h), h * 30, 30, near ? 19 : 15.5, near ? tones.ink : tones.muted); })}
      {face.close ? [15, 30, 45].map((m) => word(`q${m}`, String(m), face.hour * 30 + m / 2, 28, 11, tones.line)) : null}
    </>
  );
});

/** A sign on a ring, where something begins. */
const Sign = memo(function Sign({ x, y, icon, size, color, tones, past, asks, strong }: { x: number; y: number; icon: IconName | null; size: number; color: string; tones: Tones; past?: boolean; asks?: boolean; strong?: boolean }) {
  return (
    <View pointerEvents="none" style={[styles.at, styles.sign, { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, borderColor: color, borderWidth: strong ? 2.2 : 1.5, borderStyle: asks ? 'dashed' : 'solid', backgroundColor: icon ? tones.page : color, opacity: past ? 0.55 : 1 }]}>
      {icon ? <Icon name={icon} size={size * 0.54} color={tones.ink} /> : null}
    </View>
  );
});

/** What is going on now breathes. */
function Breath({ x, y, size, color }: { x: number; y: number; size: number; color: string }) {
  const v = useSharedValue(0);
  useEffect(() => { v.set(withRepeat(withSequence(withTiming(1, { duration: 1700 }), withTiming(0, { duration: 1700 })), -1)); return () => cancelAnimation(v); }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: 0.5 - v.get() * 0.42, transform: [{ scale: 1 + v.get() * 0.34 }] }));
  return <Animated.View pointerEvents="none" style={[styles.at, { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: color }, style]} />;
}

type Drag = { x0: number; y0: number; r: number; a: number; group: string[]; moved?: boolean; inside?: boolean; named?: string; mark?: Mark; adding?: boolean } & { does?: 'pull' | 'mark' | 'turn' | 'minutes' | 'adding' | 'nothing'; pull?: string; minutes?: number };

/** The rings as one thing to touch: turn them, pull one out or push it back, tap a time, slide what is on them, or draw minutes in the middle. */
export function Stage(p: Props) {
  const { width, height, rings, groups, marks, face, hand, adding } = p;
  const tones = useTones();
  const { lettering, calm } = useLook();
  const reduced = useReducedMotion();
  const still = calm || reduced;
  const family = lettering.heading;
  const spots = useMemo(() => placed(groups, width, height), [groups, width, height]);
  const finger = useSharedValue({ x: 0, y: 0 });
  const [pulled, setPulled] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const front = groups[0];
  const main = spots[0];
  const of = (id: string) => rings.find((r) => r.id === id)!;
  const order = rings.map((r) => r.id);
  const where = (id: string): Spot & { big: boolean } => { const g = groups.findIndex((all) => all.includes(id)); return { ...spots[g], r: radiusOf(groups[g], groups[g].indexOf(id), spots[g].r, g === 0), big: g === 0 }; };
  const inner = radiusOf(front, 0, main.r, true);
  const room = inner - 19;

  const pieces = useMemo(() => Object.fromEntries(rings.map((r) => [r.id, marks.filter((m) => m.rings.includes(r.id))])), [rings, marks]);
  /** The same pieces as before keep their drawing. */
  const kept = useKept(pieces);
  const names = groups.map((g) => {
    const taken = marks.filter((m) => m.rings.some((r) => g.includes(r))).map((m): [number, number] => [m.from, m.to]);
    // With a week around it there is always room between the last day and the first.
    return (face.is === 'parts' && face.count < 10 ? 0 : quietSpot(taken, g.length > 1 ? [6, 12, 1, 11, 5, 7] : undefined)) * 30;
  });
  const nameAt = (id: string) => { const g = groups.findIndex((all) => all.includes(id)); const s = where(id); return point(s, s.r, names[g]); };

  const drag = useHeld<Drag | null>(null);
  const begin = (x: number, y: number) => {
    const named = nearest(order, (id) => { const [a, b] = nameAt(id); return Math.hypot(a - x, b - y); });
    const close = named && (() => { const [a, b] = nameAt(named); return Math.hypot(a - x, b - y) < (front.includes(named) ? 18 : 22); })();
    const g = spots.findIndex((s, i) => Math.hypot(s.x - x, s.y - y) < s.r + (i ? 15 : 26));
    if (g < 0 && !close) { drag.set(null); return; }
    const group = g < 0 ? groups.find((all) => all.includes(named!))! : groups[g];
    const [r, a] = [Math.hypot(main.x - x, main.y - y), angleTo(main, x, y)];
    const d: Drag = { x0: x, y0: y, r, a, group, named: close ? named : undefined };
    if (group === front) {
      d.inside = r < inner - 18;
      const far = (at: number, id: string) => { const s = where(id); const [u, v] = point(s, s.r, at); return Math.hypot(u - x, v - y); };
      if (adding && far(adding.at, adding.ring) < 28) d.adding = true;
      else if (!d.inside) {
        const mine = (m: Mark) => Math.min(...m.rings.filter((id) => front.includes(id)).map((id) => far(m.at, id)));
        const near = nearest(marks.filter((m) => m.rings.some((id) => front.includes(id))), mine);
        if (near && mine(near) < 19) d.mark = near;
      }
    }
    else d.named ??= group.at(-1);
    finger.set({ x, y });
    drag.set(d);
  };
  const move = (x: number, y: number) => {
    const d = drag.get();
    if (!d) return;
    const a = angleTo(main, x, y);
    if (!d.does) {
      if (d.adding) d.does = 'adding';
      else if (Math.hypot(x - d.x0, y - d.y0) < 8) return;
      else {
        const outward = ((x - d.x0) * (d.x0 - main.x) + (y - d.y0) * (d.y0 - main.y)) / Math.max(1, d.r);
        const ring = front.length > 1 && d.group === front && !d.inside && outward > 6.5 ? nearest(front, (id) => Math.abs(where(id).r - d.r)) : undefined;
        const pull = d.named && (d.group.length > 1 || d.group !== front) ? d.named : ring;
        if (pull) { d.does = 'pull'; d.pull = pull; setPulled(pull); }
        else if (d.group !== front) d.does = 'nothing';
        else if (d.inside) d.does = p.onMinutes ? 'minutes' : 'nothing';
        else if (d.mark && !d.mark.fixed && !d.mark.past && p.onMove) d.does = 'mark';
        else d.does = p.onTurn ? 'turn' : 'nothing';
        if (d.does !== 'nothing') tick();
      }
    }
    if (d.does === 'adding') p.onAdding?.(a);
    else if (d.does === 'pull') { finger.set({ x, y }); const hot = Math.hypot(x - main.x, y - main.y) < main.r; if (hot !== over) setOver(hot); }
    else if (d.does === 'mark') p.onMove!(d.mark!.id, a, false);
    else if (d.does === 'turn') p.onTurn!(between(d.a, a), a, 'move');
    else if (d.does === 'minutes') {
      const was = d.minutes ?? 0;
      let next = a / 6;
      if (was < 12 && next > 45) next = 0;
      if (was > 48 && next < 15) next = 60;
      if (Math.round(next) !== Math.round(was)) tick();
      d.minutes = next;
      p.onMinutes!(Math.round(next), false);
    }
    d.a = a;
  };
  const end = (x: number, y: number, ok: boolean) => {
    const d = drag.get();
    drag.set(null);
    if (!d) return;
    if (d.does === 'pull') {
      setPulled(null); setOver(false);
      const from = groups.find((g) => g.includes(d.pull!))!;
      const into = groups.find((g, i) => g !== from && Math.hypot(spots[i].x - x, spots[i].y - y) < spots[i].r + 22);
      const home = spots[groups.indexOf(from)];
      if (!ok || (!into && from.length > 1 && Math.hypot(home.x - x, home.y - y) < home.r * 0.8) || (!into && from.length === 1)) return;
      if (into) return p.onGroups(join(groups, d.pull!, into, order));
      // Out of the large one it goes next to it, and the large one stays.
      const next = apart(groups, d.pull!, order);
      return p.onGroups(next.length > 1 ? inFront(next, next.find((g) => !g.includes(d.pull!) && g.some((id) => front.includes(id))) ?? next[0]) : next);
    }
    if (d.does === 'mark') return p.onMove!(d.mark!.id, d.a, true);
    if (d.does === 'turn') return p.onTurn!(0, d.a, 'end');
    if (d.does === 'minutes') return p.onMinutes!(ok ? Math.round(d.minutes ?? 0) : null, true);
    if (d.does || !ok) return;
    if (d.mark) return p.onMark(d.mark.id);
    if (d.group !== front) { tick(); return p.onGroups(inFront(groups, d.group)); }
    const other = p.onSee && d.named && d.named !== p.seen ? d.named : undefined;
    if (other) return p.onSee!(other);
    if (d.named && front.length > 1 && !p.onSee) { tick(); return p.onGroups(apart(groups, d.named, order)); }
    if (d.inside) return p.onMiddle?.();
    const ring = d.named ?? nearest(front, (id) => Math.abs(where(id).r - d.r))!;
    if (p.onSee && ring !== p.seen) return p.onSee(ring);
    // On a long piece is on what it is about.
    const hit = marks.filter((m) => m.rings.includes(ring) && mod(d.a - m.from, 360) <= m.to - m.from).sort((a, b) => a.to - a.from - (b.to - b.from))[0];
    if (hit) return p.onMark(hit.id);
    p.onRing?.(ring, d.a);
  };
  // Touch as the games take it, which every phone passes on. Where it began is kept, for a finger that leaves the rings.
  const corner = useHeld({ x: 0, y: 0 });
  const on = (e: GestureResponderEvent, then: (x: number, y: number) => void) => then(e.nativeEvent.pageX - corner.get().x, e.nativeEvent.pageY - corner.get().y);
  const touch = {
    onStartShouldSetResponder: () => true, onMoveShouldSetResponder: () => true, onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => { const { pageX, pageY, locationX, locationY } = e.nativeEvent; corner.set({ x: pageX - locationX, y: pageY - locationY }); begin(locationX, locationY); },
    onResponderMove: (e: GestureResponderEvent) => on(e, move),
    onResponderRelease: (e: GestureResponderEvent) => on(e, (x, y) => end(x, y, true)),
    onResponderTerminate: (e: GestureResponderEvent) => on(e, (x, y) => end(x, y, false)),
  };

  const goldAt = hand === null ? 0 : hand;
  const signs = useMemo(() => {
    // Next to each other there is room for one sign. The next thing keeps its own.
    const at: { ring: string; at: number; next: boolean }[] = [];
    return [...marks].sort((a, b) => Number(Boolean(b.next)) - Number(Boolean(a.next)) || Number(Boolean(a.past)) - Number(Boolean(b.past)) || a.from - b.from).map((m) => {
      const g = groups.map((all, i) => ({ all: all.filter((r) => m.rings.includes(r)), big: i === 0, spot: spots[i], group: all })).filter((x) => x.all.length);
      return g.map(({ all, big, spot, group }) => {
        const top = all.at(-1)!;
        const r = radiusOf(group, group.indexOf(top), spot.r, big);
        const free = big && !at.some((o) => o.ring === top && Math.abs(between(o.at, m.at)) * (Math.PI / 180) * r < (m.next || o.next ? 29 : 25));
        if (free) at.push({ ring: top, at: m.at, next: Boolean(m.next) });
        return { mark: m, all, top, big, spot, group, free };
      });
    }).flat();
  }, [marks, groups, spots]);

  return (
      <View testID="rings" accessible accessibilityRole={p.onStep ? 'adjustable' : 'image'} accessibilityLabel={p.says} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
        onAccessibilityAction={(e) => { const { actionName } = e.nativeEvent; if (actionName === 'activate') p.onMiddle?.(); else p.onStep?.(actionName === 'increment' ? 1 : -1); }} style={{ width, height }}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          {groups.map((g, i) => (g.length === 1 && g[0] === pulled ? null : <Around key={i} spot={spots[i]} big={i === 0} face={face} tones={tones} family={family} />))}
          {over ? <Circle cx={main.x} cy={main.y} r={main.r + 8} fill="none" stroke={tones.line} strokeWidth={1.3} strokeDasharray="3 6" /> : null}
        </Svg>
        {rings.map((r, i) => { const { big, ...spot } = where(r.id); return <Silk key={i} spot={spot} big={big} tone={r.tone} seed={i * 1.7} pieces={kept[r.id]} tones={tones} held={pulled === r.id} finger={finger} still={still} />; })}
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          {p.free?.map(([a, b]) => (b - a > 4 ? <Path key={a} d={curve(main, inner - 15, a + 1.6, b - 1.6)} fill="none" stroke={tones.line} strokeWidth={2} strokeLinecap="round" /> : null))}
          {p.timer ? <Path d={slice(main, room * 0.72, room * 0.97, 0, p.timer)} fill={tones.line} fillOpacity={0.2} stroke={tones.line} strokeWidth={1.4} /> : null}
          {/* What several people do is held together across their rings. */}
          {signs.filter((s) => s.all.length > 1 && !s.all.includes(pulled ?? '')).map(({ mark: m, all, top, spot, group, big }) => {
            const r = (id: string) => radiusOf(group, group.indexOf(id), spot.r, big);
            const [[a, b], [c, d]] = [point(spot, r(all[0]), m.at), point(spot, r(top), m.at)];
            return <Path key={`${m.id}${top}`} d={`M${a} ${b}L${c} ${d}`} stroke={tones.line} strokeWidth={big ? 1.8 : 1.2} strokeOpacity={m.past ? 0.45 : 1} />;
          })}
          {p.now !== null && p.now !== undefined ? <Path d={(() => { const [[a, b], [c, d]] = [point(main, inner - 9, p.now), point(main, main.r + 14, p.now)]; return `M${a} ${b}L${c} ${d}`; })()} stroke={tones.line} strokeOpacity={0.4} strokeWidth={1.2} /> : null}
        </Svg>
        {signs.flatMap(({ mark: m, all, top, big, spot, group, free }) => all.filter((id) => id !== pulled).map((id) => {
          const [x, y] = point(spot, radiusOf(group, group.indexOf(id), spot.r, big), m.at);
          const shows = big && id === top && free;
          const color = all.length > 1 ? tones.line : tones[of(id).tone].word;
          const size = !big ? 6 : shows ? (m.next ? 28 : 23) : 7;
          return [m.on && shows && !still ? <Breath key={`b${m.id}${id}`} x={x} y={y} size={size + 4} color={color} /> : null, <Sign key={m.id + id} x={x} y={y} size={size} icon={shows ? m.icon : null} color={color} tones={tones} past={m.past} asks={m.asks} strong={m.next} />];
        }))}
        {hand === null || !front.some((id) => id !== pulled) ? null : <Hand at={goldAt} spot={main} inner={inner} tones={tones} short={face.is === 'parts'} />}
        {groups.slice(1).map((g, i) => (hand === null || (g.length === 1 && g[0] === pulled) ? null : <Hand key={i} small at={goldAt} spot={spots[i + 1]} inner={radiusOf(g, 0, spots[i + 1].r, false)} tones={tones} short={face.is === 'parts'} />))}
        {adding ? (() => { const s = where(adding.ring); const [x, y] = point(s, s.r, adding.at); return <View pointerEvents="none" testID="handle" style={[styles.at, { left: x - 11, top: y - 11, width: 22, height: 22, borderRadius: 11, borderWidth: 2.5, borderColor: tones.line, backgroundColor: tones.page }]} />; })() : null}
        {rings.filter((r) => r.id !== pulled).map((r) => {
          const [x, y] = nameAt(r.id);
          const { big } = where(r.id);
          return (
            <View key={r.id} pointerEvents="none" testID={`name-${r.id}`} style={[styles.at, { left: x - 60, top: y - 12, width: 120, height: 24, alignItems: 'center', justifyContent: 'center' }]}>
              <View style={{ backgroundColor: tones.page, borderRadius: 11, paddingHorizontal: 2 }}><T kind="heading" accessibilityRole="none" size={big ? 17 : 15} color={tones[r.tone].word} allowFontScaling={false} numberOfLines={1} style={{ paddingHorizontal: 5, opacity: p.seen && big && front.length > 1 && r.id !== p.seen ? 0.72 : 1 }}>{r.label}</T></View>
            </View>
          );
        })}
        {groups.slice(1).map((g, i) => { const note = g.length === 1 && g[0] !== pulled ? of(g[0]).note : ''; const s = spots[i + 1]; return note ? <View key={g[0]} pointerEvents="none" style={[styles.at, { left: s.x - s.r - 10, top: s.y + s.r + 11, width: s.r * 2 + 20 }]}><T kind="small" size={13} numberOfLines={1} allowFontScaling={false} style={{ textAlign: 'center' }}>{note}</T></View> : null; })}
        {front.some((id) => id !== pulled) ? <View pointerEvents="none" style={[styles.at, { left: main.x - room, top: main.y - room, width: room * 2, height: room * 2, alignItems: 'center', justifyContent: 'center' }]}>{p.middle(room)}</View> : null}
        {/* On top of everything, so that it is always this that is touched. */}
        <View testID="touch" {...touch} style={[StyleSheet.absoluteFill, { touchAction: 'none', userSelect: 'none' } as object]} />
      </View>
  );
}

/** The gold line for now. */
function Hand({ at, spot, inner, tones, small, short }: { at: number; spot: Spot; inner: number; tones: Tones; small?: boolean; /** Only the dot outside. */ short?: boolean }) {
  const out = spot.r + (small ? 11 : short ? 15 : 13);
  const [x, y] = point(spot, out, at);
  const [x0, y0] = point(spot, inner - (small ? 9 : 21), at);
  return (
    <Svg width={(spot.x + out + 8)} height={(spot.y + out + 8)} style={styles.at} pointerEvents="none">
      {short ? null : <><Path d={`M${x0} ${y0}L${x} ${y}`} stroke={tones.page} strokeWidth={small ? 4 : 6} /><Path d={`M${x0} ${y0}L${x} ${y}`} stroke={tones.line} strokeWidth={small ? 2 : 3.2} strokeLinecap="round" /></>}
      <Circle cx={x} cy={y} r={small ? 2.5 : 4.5} fill={tones.line} />
    </Svg>
  );
}

/** Gives back the list from before for as long as nothing in it is different. */
function useKept(next: Record<string, Mark[]>) {
  const said = (list: Mark[]) => list.map((m) => `${m.from} ${m.to} ${m.thick ?? 1}${m.past ? 'p' : ''}${m.still ? 's' : ''}`).join();
  const [kept, setKept] = useState(next);
  const same = Object.keys(next).every((id) => kept[id] && said(kept[id]) === said(next[id]));
  if (same) return kept;
  const merged = Object.fromEntries(Object.entries(next).map(([id, list]) => [id, kept[id] && said(kept[id]) === said(list) ? kept[id] : list]));
  setKept(merged);
  return merged;
}

const styles = StyleSheet.create({ at: { position: 'absolute', left: 0, top: 0 }, sign: { alignItems: 'center', justifyContent: 'center' } });
