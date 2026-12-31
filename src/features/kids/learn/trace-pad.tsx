import { useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { Burst } from '@/components/motion';
import { success } from '@/lib/haptics';
import { Pic } from '../glyph';
import { faint, Honeycomb, Pill, Pills, useRoom } from '../honeycomb';
import { useKid } from '../kid';
import { Speaker, Word } from '../letters';
import { useSay } from '../sound';
import { w } from '../words';
import { wellDone } from '../rounds';
import { Bike } from './bike';
import { along, follow, letters, lineTo, roads, type LetterTrack, type Point, type Track } from './trace';

const known = new Map([...roads, ...letters].map((t) => [t.id, t.lines.map((d) => along(d))]));
export const trackOf = (id: string | undefined): Track | undefined => [...roads, ...letters].find((t) => t.id === id);
export const isLetter = (track: Track): track is LetterTrack => 'words' in track;

function Small({ track: { field: [x, y], lines }, width, color }: { track: Track; width: number; color: string }) {
  return <Svg width={width} height={(width / x) * y} viewBox={`0 0 ${x} ${y}`} aria-hidden>{lines.map((d) => <Path key={d} d={d} fill="none" stroke={color} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />)}</Svg>;
}

/** Which line to follow: roads first, then the letters. */
export function Tracks({ onOpen }: { onOpen: (id: string) => void }) {
  const { colours } = useKid();
  const { width, height, wide } = useRoom();
  const high = wide ? height / 2 - 40 : 300;
  return (
    <View style={{ gap: 16 }}>
      <Word words={w('Roads', 'Carreteras')} size={22} align="center" header />
      <Honeycomb width={width} height={high} least={112} most={190} items={roads.map((t, i) => ({ id: t.id, label: `Road ${i + 1}`, colour: 2, draw: (s) => <Small track={t} width={s * 0.66} color={colours.c[2]} />, onPress: () => onOpen(t.id) }))} />
      <Word words={w('Letters', 'Letras')} size={22} align="center" header />
      <Honeycomb width={width} height={high} least={112} most={190} items={letters.map((t) => ({ id: t.id, label: `Letter ${t.id}`, colour: 1, draw: (s) => <Small track={t} width={s * 0.5} color={colours.c[1]} />, onPress: () => onOpen(t.id) }))} />
    </View>
  );
}

const nowhere = { line: 0, at: 0 };
/** A wide track to go along with a finger. Off the track it waits. Nothing is wrong, and nothing starts over. */
export function TracePad({ track, onDone, onNext }: { track: Track; onDone: () => void; onNext: () => void }) {
  const { colours } = useKid();
  const { say } = useSay();
  const { width, height, wide } = useRoom();
  const [w0, h0] = track.field;
  const letter = isLetter(track) ? track : null;
  const color = colours.c[letter ? 1 : 2];
  const beside = wide && letter;
  const scale = Math.min((beside ? width * 0.6 : width) / w0, (height - (beside ? 90 : letter ? 230 : 130)) / h0);
  const lines = known.get(track.id)!;
  const [done, setDone] = useState(nowhere);
  const finger = useRef<{ at: Point; line: number; done: number } | null>(null);
  const finished = done.line >= lines.length;
  const wideAs = letter ? 17 : 21;

  const point = (e: GestureResponderEvent): Point => [e.nativeEvent.locationX / scale, e.nativeEvent.locationY / scale];
  const move = (e: GestureResponderEvent, first?: boolean) => {
    if (finished) return;
    const to = point(e);
    const was = first || !finger.current ? { at: to, line: done.line, done: done.at } : finger.current;
    let { line, done: at } = was;
    if (line >= lines.length) return;
    at = follow(lines[line], at, was.at, to);
    if (at === lines[line].length - 1) {
      line++; at = 0;
      if (line === lines.length) { success(); say(letter ? letter.words : wellDone); onDone(); }
    }
    finger.current = { at: to, line, done: at };
    setDone({ line, at });
  };

  const head = finished ? null : lines[done.line][done.at];
  const before = finished ? null : lines[done.line][Math.max(0, done.at - 2)];
  const back = Boolean(head && before && head[0] < before[0] - 0.4);
  const pad = (
    <View accessibilityLabel={letter ? `Trace the letter ${track.id}` : 'Follow the road'} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => move(e, true)} onResponderMove={(e) => move(e)} onResponderRelease={() => { finger.current = null; }} style={{ width: w0 * scale, height: h0 * scale, touchAction: 'none', userSelect: 'none' } as object}>
      <View pointerEvents="none">
        <Svg width={w0 * scale} height={h0 * scale} viewBox={`0 0 ${w0} ${h0}`}>
          {track.lines.map((d) => <Path key={d} d={d} fill="none" stroke={letter ? faint(color, 0.55) : colours.dark ? '#1D2336' : '#4A5459'} strokeWidth={wideAs + (letter ? 1.4 : 0)} strokeLinecap="round" strokeLinejoin="round" />)}
          {letter ? track.lines.map((d) => <Path key={d} d={d} fill="none" stroke={colours.cell} strokeWidth={wideAs} strokeLinecap="round" strokeLinejoin="round" />) : null}
          {track.lines.map((d) => <Path key={d} d={d} fill="none" stroke={letter ? faint(colours.ink, 0.4) : '#F3EFE4'} strokeWidth={1.1} strokeDasharray={letter ? '0.8 4' : '4.5 5'} strokeLinecap="round" />)}
          {lines.map((points, i) => (i < done.line || (i === done.line && done.at) ? <Path key={i} d={lineTo(points, i < done.line ? points.length - 1 : done.at)} fill="none" stroke={color} strokeWidth={letter ? 9 : 5} strokeLinecap="round" strokeLinejoin="round" /> : null))}
          {letter && !finished ? <G><Circle cx={head![0]} cy={head![1]} r={6.2} fill={color} /><SvgText x={head![0]} y={head![1] + 2.6} fontSize={7.4} fontWeight="bold" textAnchor="middle" fill={colours.cell}>{done.line + 1}</SvgText></G> : null}
        </Svg>
        {letter ? null : <View style={{ position: 'absolute', left: (lines[0].at(-1)![0] - 9) * scale, top: (lines[0].at(-1)![1] - 25) * scale }}><Pic name="house" size={18 * scale} color={colours.c[3]} /></View>}
        {letter ? null : (
          <View style={{ position: 'absolute', left: ((head ?? lines[0].at(-1)!)[0] - 17) * scale, top: ((head ?? lines[0].at(-1)!)[1] - 17) * scale, transform: [{ scaleX: back ? -1 : 1 }] }}><Bike type="scooter" width={34 * scale} colour={6} /></View>
        )}
        {finished ? <View style={{ position: 'absolute', left: (w0 * scale) / 2, top: (h0 * scale) / 2 }}><Burst count={1} colors={[...colours.c]} /></View> : null}
      </View>
    </View>
  );
  const again = () => { finger.current = null; setDone(nowhere); };
  const picture = (name: LetterTrack['pictures']['en'], size: number) => (name === 'bike' ? <Bike type="naked" width={size * 1.5} colour={1} /> : <Pic name={name} size={size} color={colours.c[1]} />);
  const size = beside ? 92 : 58;
  return (
    <View style={{ gap: 14, alignItems: 'center' }}>
      <View style={{ flexDirection: beside ? 'row' : 'column-reverse', alignItems: 'center', justifyContent: 'center', gap: beside ? 40 : 10 }}>
        {pad}
        {letter ? (
          <View style={{ gap: 14, flexDirection: beside ? 'column' : 'row', alignItems: 'center' }}>
            <Speaker words={letter.words} label="Say the word" />
            {letter.pictures.en === letter.pictures.es ? picture(letter.pictures.en, size) : <View style={{ flexDirection: 'row', gap: 12 }}>{picture(letter.pictures.en, size * 0.8)}{picture(letter.pictures.es, size * 0.8)}</View>}
            <Word words={letter.words} size={beside ? 34 : 24} align={beside ? 'center' : 'left'} />
          </View>
        ) : null}
      </View>
      <Pills>
        <Pill words={w('Again', 'Otra vez')} glyph="again" colour={2} disabled={!done.line && !done.at} onPress={again} />
        <Pill words={w('Next', 'Siguiente')} glyph="next" colour={1} on={finished} onPress={onNext} />
      </Pills>
    </View>
  );
}
