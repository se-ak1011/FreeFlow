import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Path } from 'react-native-svg';
import { Segments } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, IconButton, T, useAccent, useLook } from '@/components/ui';
import { angleAt } from '@/features/clock/dial';
import { dayLabel, fromDay, timeNow, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { onDay, type Entry } from './entries';
import { aheadFirst, fortnightOf, length, nextUp, pictures, quiet, signOf, toneOf, type Picture } from './picture';
import type { CalendarOf } from './use-calendar';
import { EntryRow } from './views';

/** How something looks in a drawing: its shade behind it, and the colour of its icon. */
export interface Look { fill: string; ink: string }
interface Drawn {
  width: number; days: string[]; /** What is on each of the days. */ on: Entry[][]; look: (e: Entry) => Look; next?: Entry;
  /** On Home, where there is less room. */ tight?: boolean;
  /** The day that is unfolded. */ day: string | null; onDay: (day: string) => void; list: (day: string) => ReactNode;
}

const said = (day: string, list: Entry[]) => `${dayLabel(day)}, ${list.length} planned${list.length ? `: ${list.map((e) => e.title).join(', ')}` : ''}`;
const weekday = (day: string) => fromDay(day).toLocaleDateString('en-GB', { weekday: 'short' });
const number = (day: string) => Number(day.slice(8));
const at = (entry: Entry) => entry.time.slice(0, 5);
/** At most `max` icons: when there are more, the last one says how many. */
const some = (list: Entry[], max: number) => (list.length > max ? { shown: list.slice(0, max - 1), more: list.length - max + 1 } : { shown: list, more: 0 });

/** Two weeks at a glance: as a road, a wheel or a wall. Tap a day to see what is on it. */
export function Pictures({ calendar, picture, onPicture, day, onDay: choose, tight, paint }: {
  calendar: CalendarOf; picture: Picture; onPicture?: (picture: Picture) => void; day: string; onDay: (day: string) => void;
  /** Smaller, and what is on a day unfolds underneath. */ tight?: boolean; /** Colours of its own, instead of those of the tags. */ paint?: (e: Entry) => Look;
}) {
  const { tones, mode } = useLook();
  const [width, setWidth] = useState(0);
  const [unfolded, setUnfolded] = useState<string | null>(null);
  const now = today();
  const days = fortnightOf(day, now);
  const entries = calendar.between(days[0], days[length - 1]);
  const look = (e: Entry): Look => {
    if (paint) return paint(e);
    const tone = tones[toneOf(e, calendar.tags)];
    return quiet(e) ? { fill: tone.soft, ink: tone.strong } : { fill: tone.fill, ink: '#FFFFFF' };
  };
  const press = (d: string) => { tick(); if (tight || picture !== 'wheel') setUnfolded(unfolded === d ? null : d); choose(d); };
  const list = (d: string) => <DayList day={d} entries={onDay(entries, d)} calendar={calendar} onClose={picture === 'wheel' && !tight ? undefined : () => setUnfolded(null)} />;
  const drawn: Drawn = {
    width: tight && picture === 'wheel' ? Math.min(width, 292) : width, tight, days, on: days.map((d) => aheadFirst(onDay(entries, d), d, now, timeNow())), look, next: nextUp(entries, days[0], now, timeNow()), onDay: press, list,
    day: picture === 'wheel' && !tight ? day : unfolded && days.includes(unfolded) ? unfolded : null,
  };
  const Drawing = { road: Road, wheel: Wheel, wall: Wall }[picture];
  return (
    <View style={{ gap: space.m }}>
      {onPicture ? <Segments name="Which picture" options={pictures} value={picture} onChange={(value) => { setUnfolded(null); onPicture(value); }} /> : null}
      <View testID="picture" onLayout={(e) => setWidth(Math.min(460, Math.floor(e.nativeEvent.layout.width)))} style={{ alignItems: 'center' }}>{width ? <Drawing key={mode} {...drawn} /> : null}</View>
      {tight && drawn.day ? list(drawn.day) : null}
    </View>
  );
}

function DayList({ day, entries, calendar, onClose }: { day: string; entries: Entry[]; calendar: CalendarOf; onClose?: () => void }) {
  return (
    <View>
      <View style={styles.head}>
        <T kind="heading" size={19} style={{ flex: 1 }}>{dayLabel(day)}</T>
        {calendar.fixed ? null : <Button small kind="soft" icon="plus" label="Add" onPress={() => calendar.add(day)} />}
        {onClose ? <IconButton name="x" label={`Fold up ${dayLabel(day)}`} onPress={onClose} /> : null}
      </View>
      {entries.map((e) => <EntryRow key={e.key} entry={e} onOpen={calendar.open} />)}
      {entries.length ? null : <T kind="small">Nothing planned.</T>}
    </View>
  );
}

/** A round icon in the shade of what it is about. */
function Dot({ entry, look, size, more }: { entry?: Entry; look?: Look; size: number; more?: number }) {
  const accent = useAccent();
  const { mode } = useLook();
  return (
    <View style={[styles.middle, { width: size, height: size, borderRadius: size / 2, backgroundColor: look?.fill ?? accent.soft, borderWidth: 1.5, borderColor: mode === 'dark' ? 'rgba(255, 255, 255, 0.16)' : '#FFFFFF' }]}>
      {entry ? <Icon name={signOf(entry)} size={Math.round(size * 0.5)} color={look?.ink} /> : <T kind="small" size={12} strong color={accent.strong} allowFontScaling={false}>{`+${more}`}</T>}
    </View>
  );
}

/** Where the days are on the road, for a width of 100. */
const stops = [[25, 25], [72, 46], [50, 65], [22, 75], [16, 92], [38, 104], [64, 105], [84, 114], [80, 131], [58, 139], [34, 139], [15, 147], [22, 162], [52, 166]];
/** The same with less room: three lanes. */
const tightStops = [[15, 16], [39, 17], [58, 16], [77, 17], [92, 31], [74, 45], [54, 44], [34, 45], [14, 47], [8, 63], [26, 74], [46, 73], [66, 74], [86, 73]];
const lineOf = (stops: number[][]) => stops.slice(1).reduce((line, [x, y], i) => {
  const [a, b, d] = [stops[Math.max(0, i - 1)], stops[i], stops[Math.min(stops.length - 1, i + 2)]];
  return `${line}C${b[0] + (x - a[0]) / 6} ${b[1] + (y - a[1]) / 6} ${x - (d[0] - b[0]) / 6} ${y - (d[1] - b[1]) / 6} ${x} ${y}`;
}, `M${stops[0][0]} ${stops[0][1]}`);
const roads = { wide: { stops, line: lineOf(stops), tall: 176, big: 46, wide: 8 }, tight: { stops: tightStops, line: lineOf(tightStops), tall: 82, big: 28, wide: 6 } };

/** A road that starts with today, and gets smaller further away. */
function Road({ width, days, on, look, next, day, onDay: press, list, tight }: Drawn) {
  const { stops, line, tall: roadTall, big: large, wide } = roads[tight ? 'tight' : 'wide'];
  const accent = useAccent();
  const colors = useColors();
  const { mode, corner } = useLook();
  const [tall, setTall] = useState(0);
  const u = width / 100;
  const open = day ? days.indexOf(day) : -1;
  const bubble = open < 0 || tight ? 0 : (stops[open][1] + (open ? 6 : 24)) * u;
  const big = large * u;
  const first = some(on[0], tight ? 2 : 3);
  return (
    <View style={{ width, height: Math.max(roadTall * u, open < 0 || tight ? 0 : bubble + tall + 8) }}>
      <Svg width={width} height={roadTall * u} viewBox={`0 0 100 ${roadTall}`} style={StyleSheet.absoluteFill}>
        <Path d={line} fill="none" stroke={mode === 'dark' ? '#2A2338' : accent.soft} strokeWidth={wide} strokeLinecap="round" />
        <Path d={line} fill="none" stroke={accent.strong} strokeOpacity={0.55} strokeWidth={0.7} strokeDasharray="0.6 3" strokeLinecap="round" />
      </Svg>
      <Press accessibilityRole="button" accessibilityLabel={said(days[0], on[0])} accessibilityState={{ expanded: open === 0 }} onPress={() => press(days[0])}
        style={[styles.middle, tight ? { backgroundColor: mode === 'dark' ? '#2A2338' : colors.surface } : accent.solid, { position: 'absolute', left: stops[0][0] * u - big / 2, top: stops[0][1] * u - big / 2, width: big, height: big, borderRadius: big / 2, borderWidth: 2, borderColor: accent.strong, gap: tight ? 0 : 4 }]}>
        <T kind="heading" size={tight ? 17 : 21} color={tight ? colors.ink : '#FFFFFF'} accessibilityRole="none" allowFontScaling={false} style={{ paddingHorizontal: 5 }}>{dayLabel(days[0])}</T>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {first.shown.map((e) => <Dot key={e.key} entry={e} look={look(e)} size={(tight ? 9 : 12) * u} />)}
          {first.more ? <Dot more={first.more} size={(tight ? 9 : 12) * u} /> : null}
        </View>
        {tight && on[0].length ? null : <T kind="small" size={12} color={tight ? colors.muted : '#FFFFFF'} allowFontScaling={false}>{on[0].length ? `${on[0].length} planned` : 'free'}</T>}
      </Press>
      {next && !tight ? (
        <View style={{ position: 'absolute', left: 52 * u, top: 5 * u, width: 47 * u }}>
          <T kind="small" size={12}>Next up</T>
          <T strong size={15} numberOfLines={2}>{next.title}</T>
          <T kind="small" size={13} numberOfLines={1}>{[next.from > days[0] || !at(next) ? dayLabel(next.from < days[0] ? days[0] : next.from) : '', at(next)].filter(Boolean).join(', ')}</T>
        </View>
      ) : null}
      {days.slice(1).map((d, j) => {
        const i = j + 1;
        const [x, y] = [stops[i][0] * u, stops[i][1] * u];
        const { shown, more } = some(on[i], tight ? 2 : 3);
        const count = shown.length + (more ? 1 : 0);
        const size = (tight ? (count > 1 ? 9 : 10.5) : (count > 1 ? 11.5 : 15) * (1 - i * 0.018)) * u;
        const step = size * 0.82;
        const box = Math.max(tight ? 18 * u : 48, size + step * (count - 1));
        const high = Math.max(size, 14);
        return (
          <Press key={d} accessibilityRole="button" accessibilityLabel={said(d, on[i])} accessibilityState={{ expanded: open === i }} onPress={() => press(d)}
            style={{ position: 'absolute', left: Math.min(width - box, Math.max(0, x - box / 2)), top: y - high / 2 - 17, width: box, minHeight: 44, alignItems: 'center' }}>
            <T kind="small" size={11.5} strong={count > 0} color={open === i ? accent.strong : count ? colors.ink : colors.muted} numberOfLines={1} allowFontScaling={false} style={{ height: 17 }}>{`${weekday(d)} ${number(d)}`}</T>
            {count ? (
              <View style={{ flexDirection: 'row' }}>
                {shown.map((e, k) => <View key={e.key} style={{ marginLeft: k ? step - size : 0 }}><Dot entry={e} look={look(e)} size={size} /></View>)}
                {more ? <View style={{ marginLeft: step - size }}><Dot more={more} size={size} /></View> : null}
              </View>
            ) : <View style={{ width: 9, height: 9, borderRadius: 5, marginTop: 2.5, backgroundColor: accent.strong, opacity: 0.6 }} />}
          </Press>
        );
      })}
      {day && !tight ? (
        <View onLayout={(e) => setTall(e.nativeEvent.layout.height)} style={{ position: 'absolute', top: bubble, left: 0, right: 0, padding: space.m, borderRadius: corner, backgroundColor: mode === 'dark' ? '#221C2E' : '#FFFFFF', borderWidth: 1.5, borderColor: accent.strong, boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)' }}>{list(day)}</View>
      ) : null}
    </View>
  );
}

/** When the wheel was last let go: that isn't a press on a day. */
const letGo = { at: 0 };
const turned = () => { letGo.at = Date.now(); };
const justTurned = () => Date.now() - letGo.at < 400;

const slice = 360 / length;
const point = (r: number, degrees: number) => [50 + r * Math.sin((degrees * Math.PI) / 180), 50 - r * Math.cos((degrees * Math.PI) / 180)];
/** A piece of a ring, `gap` apart from its neighbours. */
const piece = (from: number, to: number, middle: number, gap = 0.5) => {
  const half = (r: number) => slice / 2 - (gap / r) * (180 / Math.PI);
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = [point(from, middle - half(from)), point(from, middle + half(from)), point(to, middle + half(to)), point(to, middle - half(to))];
  return `M${ax} ${ay}A${from} ${from} 0 0 1 ${bx} ${by}L${cx} ${cy}A${to} ${to} 0 0 0 ${dx} ${dy}Z`;
};
const [inner, outer] = [24, 40.3];

/** All days in a circle, with today at the top. The chosen day can be pulled round. */
function Wheel({ width: size, days, on, look, next, day, onDay: press, list, tight }: Drawn) {
  const accent = useAccent();
  const colors = useColors();
  const { mode } = useLook();
  const [turning, setTurning] = useState(false);
  const u = size / 100;
  const chosen = Math.max(0, days.indexOf(day ?? days[0]));
  const under = (x: number, y: number) => Math.round(angleAt(x, y, size) / slice) % length;
  // Only from the chosen day, so that the page still scrolls with a finger on the wheel.
  const held = (x: number, y: number) => { const r = Math.hypot(x / u - 50, y / u - 50); return under(x, y) === chosen && r > inner - 2 && r < 50; };
  const turn = Gesture.Pan().runOnJS(true).minDistance(5)
    .onTouchesDown((e, state) => { const [t] = e.allTouches; if (!t || e.numberOfTouches > 1 || !held(t.x, t.y)) state.fail(); })
    // In a browser it goes on after failing.
    .onStart((e) => { if (held(e.x - e.translationX, e.y - e.translationY)) setTurning(true); })
    .onUpdate((e) => { const i = under(e.x, e.y); if (turning && i !== chosen) press(days[i]); })
    .onFinalize(() => { if (turning) turned(); setTurning(false); });
  const empty = mode === 'dark' ? 'rgba(255, 255, 255, 0.07)' : 'rgba(60, 30, 110, 0.07)';
  const hub = (inner - 2.5) * 2 * u;
  return (
    <View style={{ gap: space.s, alignSelf: 'stretch', alignItems: 'center' }}>
      <GestureDetector gesture={turn}>
        <View testID="wheel" style={{ width: size, height: size }}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            {days.map((d, i) => {
              const { shown, more } = some(on[i], 3);
              const parts = [...shown.map((e) => look(e).fill), ...(more ? [accent.soft] : [])];
              const step = (outer - inner) / (parts.length || 1);
              return parts.length ? parts.map((fill, k) => <Path key={d + k} d={piece(inner + k * step + (k ? 0.3 : 0), inner + (k + 1) * step - (k < parts.length - 1 ? 0.3 : 0), i * slice)} fill={fill} />)
                : <Path key={d} d={piece(inner, outer, i * slice)} fill={empty} />;
            })}
            <Path d={piece(inner - 0.6, outer + 0.6, chosen * slice, 0)} fill="none" stroke={mode === 'dark' ? '#FFFFFF' : accent.strong} strokeWidth={0.9} strokeLinejoin="round" />
            <Circle cx={50} cy={50} r={inner - 2.5} fill={accent.soft} stroke={accent.strong} strokeWidth={0.5} />
          </Svg>
          {days.map((d, i) => {
            const { shown, more } = some(on[i], 3);
            const count = shown.length + (more ? 1 : 0);
            const step = (outer - inner) / (count || 1);
            const [cx, cy] = point((inner + outer) / 2 + 2, i * slice);
            const [lx, ly] = point(46.4, i * slice);
            const icon = Math.min(20, step * u * 0.72);
            const spot = (k: number) => { const [x, y] = point(inner + (k + 0.5) * step, i * slice); return { position: 'absolute' as const, left: x * u - 12, top: y * u - 12, width: 24, height: 24 }; };
            return (
              <View key={d} style={StyleSheet.absoluteFill} pointerEvents="box-none">
                {shown.map((e, k) => <View key={e.key} pointerEvents="none" style={[styles.middle, spot(k)]}><Icon name={signOf(e)} size={icon} color={look(e).ink} /></View>)}
                {more ? <View pointerEvents="none" style={[styles.middle, spot(count - 1)]}><T kind="small" size={11} strong color={accent.strong} allowFontScaling={false}>{`+${more}`}</T></View> : null}
                <View pointerEvents="none" style={[styles.middle, { position: 'absolute', left: lx * u - 16, top: ly * u - 15, width: 32, height: 30 }]}>
                  <T kind="small" size={9.5} color={i === chosen ? colors.ink : colors.muted} allowFontScaling={false} style={{ lineHeight: 12 }}>{weekday(d)}</T>
                  <T kind="small" size={13} strong color={i === chosen ? colors.ink : colors.muted} allowFontScaling={false} style={{ lineHeight: 16 }}>{number(d)}</T>
                </View>
                <Press accessibilityRole="button" accessibilityLabel={said(d, on[i])} accessibilityState={{ selected: i === chosen }} onPress={() => { if (!justTurned()) press(d); }} style={{ position: 'absolute', left: cx * u - 24, top: cy * u - 24, width: 48, height: 48, borderRadius: 24 }} />
              </View>
            );
          })}
          <View pointerEvents="none" style={[styles.middle, { position: 'absolute', left: (size - hub) / 2, top: (size - hub) / 2, width: hub, height: hub, padding: 12 }]}>
            {next ? (
              <>
                <T kind="small" size={11.5} allowFontScaling={false}>Next up</T>
                <Icon name={signOf(next)} size={22} color={accent.strong} />
                <T kind="heading" size={19} accessibilityRole="none" numberOfLines={1} allowFontScaling={false} style={{ paddingHorizontal: 5 }}>{next.from <= today() && at(next) ? at(next) : dayLabel(next.from < days[0] ? days[0] : next.from).replace(/ [A-Z].*$/, '')}</T>
                <T kind="small" size={12} color={colors.ink} numberOfLines={2} allowFontScaling={false} style={{ textAlign: 'center' }}>{next.title}</T>
              </>
            ) : <T kind="heading" size={19} accessibilityRole="none" allowFontScaling={false}>All free</T>}
          </View>
        </View>
      </GestureDetector>
      {tight ? null : <View style={{ alignSelf: 'stretch' }}>{list(days[chosen])}</View>}
    </View>
  );
}

/** Every day a tile, which fills up with what is on it. What is on a day unfolds under its row. */
function Wall(drawn: Drawn) {
  return drawn.tight ? <LowWall {...drawn} /> : <TallWall {...drawn} />;
}

/** Two rows of seven days. */
function LowWall({ width, days, on, look, day, onDay: press }: Drawn) {
  const accent = useAccent();
  const colors = useColors();
  const { mode } = useLook();
  const gap = 4;
  const one = (width - 6 * gap) / 7;
  return (
    <View style={{ width, flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {days.map((d, i) => {
        const { shown, more } = some(on[i], 3);
        const count = shown.length + (more ? 1 : 0);
        return (
          <Press key={d} accessibilityRole="button" accessibilityLabel={said(d, on[i])} accessibilityState={{ expanded: d === day }} onPress={() => press(d)}
            style={[{ width: one, height: 112, borderRadius: 11, overflow: 'hidden', backgroundColor: mode === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(60, 30, 110, 0.07)' }, d === day && { borderWidth: 2, borderColor: mode === 'dark' ? '#FFFFFF' : accent.strong }]}>
            <View style={[{ alignItems: 'center', paddingVertical: 2 }, i === 0 && accent.solid]}>
              <T kind="small" size={10.5} color={i ? colors.muted : '#FFFFFF'} allowFontScaling={false} style={{ lineHeight: 13 }}>{weekday(d)}</T>
              <T kind="small" size={14} strong color={i ? colors.ink : '#FFFFFF'} allowFontScaling={false} style={{ lineHeight: 17 }}>{number(d)}</T>
            </View>
            {count === 1 ? <View style={{ flex: 0.6 }} /> : null}
            {shown.map((e) => <View key={e.key} style={[styles.middle, { flex: 1, backgroundColor: look(e).fill, marginTop: 1.5 }]}><Icon name={signOf(e)} size={count === 1 ? 20 : count === 2 ? 17 : 13} color={look(e).ink} /></View>)}
            {more ? <View style={[styles.middle, { flex: 1, backgroundColor: accent.soft, marginTop: 1.5 }]}><T kind="small" size={11} strong color={accent.strong} allowFontScaling={false}>{`+${more}`}</T></View> : null}
          </Press>
        );
      })}
    </View>
  );
}

function TallWall({ width, days, on, look, day, onDay: press, list }: Drawn) {
  const accent = useAccent();
  const colors = useColors();
  const { mode, corner } = useLook();
  const gap = 6;
  const one = (width - 3 * gap) / 4;
  const tile = { borderRadius: Math.min(corner, 18), overflow: 'hidden' as const, backgroundColor: mode === 'dark' ? 'rgba(255, 255, 255, 0.07)' : 'rgba(60, 30, 110, 0.07)' };
  const ring = (d: string) => (d === day ? { borderWidth: 2, borderColor: mode === 'dark' ? '#FFFFFF' : accent.strong } : null);
  const rows = [[0, 1], [2, 3, 4, 5], [6, 7, 8, 9], [10, 11, 12, 13]];
  const today = some(on[0], 3);
  return (
    <View style={{ width, gap }}>
      {rows.map((row) => {
        const open = row.find((i) => days[i] === day);
        return (
          <View key={row[0]} style={{ gap }}>
            <View style={{ flexDirection: 'row', gap }}>
              {row.map((i) => {
                const d = days[i];
                const props = { accessibilityRole: 'button' as const, accessibilityLabel: said(d, on[i]), accessibilityState: { expanded: d === day }, onPress: () => press(d) };
                if (!i) {
                  return (
                    <Press key={d} {...props} style={[tile, { width: one * 3 + gap * 2, height: 150 }, ring(d)]}>
                      <T kind="heading" size={20} accessibilityRole="none" allowFontScaling={false} style={{ paddingHorizontal: 12, paddingTop: 5 }}>{dayLabel(d)}</T>
                      <View style={{ flex: 1, flexDirection: 'row', gap: 2 }}>
                        {today.shown.map((e) => {
                          const { fill, ink } = look(e);
                          return (
                            <View key={e.key} style={[styles.middle, { flex: 1, backgroundColor: fill, padding: 4, gap: 3 }]}>
                              <Icon name={signOf(e)} size={28} color={ink} />
                              <T kind="small" size={12} strong color={ink} numberOfLines={2} allowFontScaling={false} style={{ textAlign: 'center' }}>{e.title}</T>
                              {e.time ? <T kind="small" size={11.5} color={ink} allowFontScaling={false}>{at(e)}</T> : null}
                            </View>
                          );
                        })}
                        {today.more ? <View style={[styles.middle, { flex: 1, backgroundColor: accent.soft }]}><T strong color={accent.strong}>{`+${today.more}`}</T></View> : null}
                        {on[0].length ? null : <View style={[styles.middle, { flex: 1 }]}><T kind="small">free</T></View>}
                      </View>
                    </Press>
                  );
                }
                const { shown, more } = some(on[i], 3);
                const count = shown.length + (more ? 1 : 0);
                return (
                  <Press key={d} {...props} style={[tile, { width: one, height: i === 1 ? 150 : 118 }, ring(d)]}>
                    <T kind="small" size={12} strong color={count ? colors.ink : colors.muted} allowFontScaling={false} numberOfLines={1} style={{ textAlign: 'center', paddingVertical: 4 }}>{`${weekday(d)} ${number(d)}`}</T>
                    {count ? <View style={{ flex: count === 1 ? 0.45 : 0.001 }} /> : null}
                    {shown.map((e) => <View key={e.key} style={[styles.middle, { flex: 1, backgroundColor: look(e).fill, marginTop: 1.5 }]}><Icon name={signOf(e)} size={count === 1 ? 26 : count === 2 ? 20 : 16} color={look(e).ink} /></View>)}
                    {more ? <View style={[styles.middle, { flex: 1, backgroundColor: accent.soft, marginTop: 1.5 }]}><T kind="small" size={12} strong color={accent.strong} allowFontScaling={false}>{`+${more}`}</T></View> : null}
                    {count ? null : <View style={[styles.middle, { flex: 1, paddingBottom: 14 }]}><T kind="small" size={12} allowFontScaling={false}>free</T></View>}
                  </Press>
                );
              })}
            </View>
            {open === undefined ? null : <View style={{ paddingVertical: space.xs, paddingHorizontal: space.xs }}>{list(days[open])}</View>}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  middle: { alignItems: 'center', justifyContent: 'center' },
});
