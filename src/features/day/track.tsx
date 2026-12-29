import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Line, Path } from 'react-native-svg';
import { Press } from '@/components/motion';
import { Icon, T, useLook } from '@/components/ui';
import { signOf } from '@/features/calendar/picture';
import { Caption, MomentButtons, type Moment, type Part } from './now';
import { isLoose, shapeOf } from './pieces';
import { toTime } from './plan';
import { onRing, round } from './rings';
import { kindOf, names } from './view';

/** A browser also calls letting go after a slide a press. */
let slidAt = -1000;
const noteSlide = () => { slidAt = performance.now(); };
const justSlid = () => performance.now() - slidAt < 350;

type Place = { away: number; /** From the outside or the top, 0 to 1. */ deep: number } | null;
/** Everything still to come can be touched, a finger can slide along it, and an empty time adds something there. */
function useTouch({ parts, pick, look, add }: Moment, placeAt: (x: number, y: number) => Place) {
  const at = (x: number, y: number) => {
    const place = placeAt(x, y);
    const here = place ? parts.filter((p) => place.away >= p.from - 1 && place.away <= p.to + 1) : [];
    return place && { ...place, part: here.find((p) => Math.floor(place.deep * p.lanes) === p.lane) ?? here[0] };
  };
  const press = (part: Part) => { if (!justSlid()) look(part.key === pick ? null : part.key); };
  const slide = Gesture.Pan().runOnJS(true).minDistance(8)
    .onTouchesDown((e, state) => { const [t] = e.allTouches; if (!t || e.numberOfTouches > 1 || !at(t.x, t.y)) state.fail(); })
    .onUpdate((e) => { if (!at(e.x - e.translationX, e.y - e.translationY)) return; noteSlide(); const hit = at(e.x, e.y); if (hit?.part) look(hit.part.key); });
  const touch = (e: { nativeEvent: object }) => {
    const { locationX, locationY, offsetX, offsetY } = e.nativeEvent as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const hit = at(locationX ?? offsetX ?? 0, locationY ?? offsetY ?? 0);
    if (!hit || justSlid()) return;
    if (hit.part) press(hit.part); else add(hit.away);
  };
  return { slide, touch, press };
}

export const said = (p: Part, next: boolean) => `${p.dot.day ? 'Tomorrow ' : ''}${toTime(p.dot.slot.from)} ${p.dot.slot.title}, ${names[p.area]}${next ? ', next' : ''}`;
export const sign = (p: Part) => signOf({ title: p.dot.slot.title, source: { kind: kindOf[p.dot.slot.kind] } as never });
/** The hour hand is a little after the start, so that it is clear where the day comes from. */
const lead = 26;
const degreesOf = (away: number) => -90 + (180 * (away + lead)) / (round + lead);

export const arcSizes = (width: number) => { const outer = Math.min(196, width / 2 - 9); return { outer, inner: outer - Math.min(40, Math.max(30, outer * 0.205)), height: outer + 12 }; };

/** The next twelve hours as half a ring, from now on the left. Filled has its time, dashed goes wherever there is room. The words are under it. */
export function Horizon({ of, width, large }: { of: Moment; width: number; /** A bit larger words, on a card of its own. */ large?: boolean }) {
  const { accents, colors, mode } = useLook();
  const { outer, inner, height } = arcSizes(width);
  const [x0, y0] = [width / 2, height - 2];
  const { slide, touch, press } = useTouch(of, (x, y) => {
    const [dx, dy] = [x - x0, y - y0];
    const r = Math.hypot(dx, dy);
    const away = ((Math.atan2(dx, -dy) * 180) / Math.PI + 90) / 180 * (round + lead) - lead;
    return r < inner - 6 || r > outer + 9 || dy > 2 || away < -lead || away > round ? null : { away: Math.max(0, away), deep: Math.min(0.99, Math.max(0, (outer - r) / (outer - inner))) };
  });
  const laneOf = (p: Part) => { const each = (outer - inner - 2) / p.lanes; const to = outer - 1 - p.lane * each; return [to - each + (p.lanes > 1 ? 1 : 0), to]; };
  const put = (degrees: number, r: number) => { const [x, y] = onRing(degrees, r, 0); return [x + x0, y + y0]; };
  const line = (degrees: number, from: number, to: number) => { const [[x1, y1], [x2, y2]] = [put(degrees, from), put(degrees, to)]; return { x1, y1, x2, y2 }; };
  const shape = (a: number, b: number, from: number, to: number) => shapeOf(a, b, from, to, 0);
  const firstHour = 60 - (of.minute % 60 || 60);
  const wide = inner * 1.62;
  const longest = Math.max(...of.title.split(' ').map((w) => w.length));
  const size = Math.min(large ? 27 : 26, wide / (longest * 0.58));
  return (
    <View testID="day" style={{ width, height }}>
      <GestureDetector gesture={slide}>
        <View style={{ width, height }}>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Path transform={`translate(${x0} ${y0})`} d={shape(-90, 90, inner, outer)} fill={colors.surface} stroke={mode === 'light' ? colors.line : 'none'} strokeWidth={1} />
            {Array.from({ length: 12 }, (_, i) => { const away = firstHour + i * 60; const main = ((of.minute + away) / 60) % 3 === 0; return <Line key={i} {...line(degreesOf(away), outer + 4, outer + (main ? 9 : 7))} stroke={colors.ink} strokeOpacity={main ? 0.75 : 0.28} strokeWidth={main ? 1.8 : 1.2} strokeLinecap="round" />; })}
            {of.parts.map((p) => {
              const [a, b] = laneOf(p);
              const loose = isLoose(p.dot.slot);
              const { piece, rim } = p === of.about && !p.lit ? accents.home : accents[p.area];
              return <Path key={p.key} testID={loose ? 'loose' : 'piece'} transform={`translate(${x0} ${y0})`} d={shape(degreesOf(p.from) + 0.35, degreesOf(p.to) - 0.35, a, b)} opacity={p.dim ? 0.3 : 1} fill={loose ? colors.surface : piece} stroke={p.lit ? colors.ink : rim} strokeWidth={p.lit ? 2 : 1.1} strokeDasharray={loose && !p.lit ? '3.5 3' : undefined} strokeLinejoin="round" />;
            })}
            <Line {...line(degreesOf(0), inner - 6, outer + 5)} stroke={colors.ink} strokeWidth={2.6} strokeLinecap="round" />
          </Svg>
          <Pressable testID="touch" accessibilityRole="button" accessibilityLabel="Add to your day" style={StyleSheet.absoluteFill} onPress={touch} />
          {of.parts.map((p) => {
            const [a, b] = laneOf(p);
            const long = ((degreesOf(p.to) - degreesOf(p.from)) * Math.PI) / 180 * ((a + b) / 2) - 3;
            // Too short for a drawing is only a colour. The words say what it is.
            const icon = Math.min(17, long * 0.78, (b - a) * 0.62);
            const box = Math.max(20, Math.min(b - a, long));
            const [x, y] = put((degreesOf(p.from) + degreesOf(p.to)) / 2, (a + b) / 2);
            return (
              <Pressable key={p.key} accessibilityRole="button" accessibilityLabel={said(p, p === of.about && !p.lit)} accessibilityState={{ selected: p.lit }} onPress={() => press(p)}
                style={[styles.center, { position: 'absolute', left: x - box / 2, top: y - box / 2, width: box, height: box, opacity: p.dim ? 0.35 : 1 }]}>
                {icon >= 10 ? <Icon name={sign(p)} size={icon} color={isLoose(p.dot.slot) ? (p === of.about && !p.lit ? accents.home.strong : colors.ink) : accents[p === of.about && !p.lit ? 'home' : p.area].word} /> : null}
              </Pressable>
            );
          })}
        </View>
      </GestureDetector>
      <View pointerEvents="box-none" style={[styles.center, { position: 'absolute', left: x0 - wide / 2, width: wide, bottom: 0, gap: 8 }]}>
        <Press accessibilityRole="button" accessibilityLabel={of.label} onPress={of.press} style={styles.center}>
          <Caption of={of} />
          <T strong size={size} color={colors.ink} numberOfLines={2} allowFontScaling={false} style={{ textAlign: 'center', lineHeight: size * 1.2 }}>{of.title}</T>
          {of.says ? <T size={13} color={colors.muted} allowFontScaling={false} numberOfLines={1} style={{ marginTop: 1 }}>{of.says}</T> : null}
        </Press>
        <MomentButtons of={of} />
      </View>
    </View>
  );
}

/** The same twelve hours as a straight strip. */
export function Strip({ of, height, hours, end }: { of: Moment; height: number; /** Under it, every three. */ hours?: boolean; end?: ReactNode }) {
  const { accents, colors } = useLook();
  const [width, setWidth] = useState(0);
  const from = 5;
  const each = (width - from) / round;
  const { slide, touch, press } = useTouch(of, (x, y) => (x < 0 || x > width ? null : { away: Math.max(0, (x - from) / each), deep: Math.min(0.99, Math.max(0, (y - 6) / height)) }));
  const first = (180 - (of.minute % 180)) % 180;
  return (
    <View testID="day" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <GestureDetector gesture={slide}>
        <View style={{ height: height + 12 }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 6, height, borderRadius: Math.min(7, height / 2), backgroundColor: colors.well }} />
          <Pressable testID="touch" accessibilityRole="button" accessibilityLabel="Add to your day" style={StyleSheet.absoluteFill} onPress={touch} />
          {width ? of.parts.map((p) => {
            const loose = isLoose(p.dot.slot);
            const { wave, piece, rim, word } = p === of.about && !p.lit ? accents.home : accents[p.area];
            const lane = height / p.lanes;
            const long = Math.max(4, (p.to - p.from) * each - 1.5);
            return (
              <Pressable key={p.key} testID={loose ? 'loose' : 'piece'} accessibilityRole="button" accessibilityLabel={said(p, p === of.about && !p.lit)} accessibilityState={{ selected: p.lit }} hitSlop={{ top: 5, bottom: 5 }} onPress={() => press(p)}
                style={[styles.center, { position: 'absolute', left: from + p.from * each, top: 6 + p.lane * lane, width: long, height: lane - (p.lanes > 1 ? 1 : 0), borderRadius: Math.min(5, lane / 3), backgroundColor: loose ? piece : height > 20 ? piece : wave, borderWidth: loose || p.lit || height > 20 ? 1.1 : 0, borderStyle: loose && !p.lit ? 'dashed' : 'solid', borderColor: p.lit ? colors.ink : rim, opacity: p.dim ? 0.3 : 1 }]}>
                {height > 20 && Math.min(long, lane) > 15 ? <Icon name={sign(p)} size={Math.min(14, long * 0.7, lane * 0.6)} color={word} /> : null}
              </Pressable>
            );
          }) : null}
          <View pointerEvents="none" style={{ position: 'absolute', left: 1, top: 1, width: 2.6, height: height + 10, borderRadius: 2, backgroundColor: colors.ink }} />
        </View>
      </GestureDetector>
      {hours && width ? (
        <View style={{ height: 17 }} aria-hidden>{Array.from({ length: 4 }, (_, i) => first + i * 180).filter((a) => a > 14 && a < round - 20).map((a) => <T key={a} size={11} color={colors.muted} allowFontScaling={false} style={{ position: 'absolute', left: from + a * each - 20, width: 40, textAlign: 'center' }}>{toTime((of.minute + a) % (2 * round))}</T>)}</View>
      ) : null}
      {end}
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
