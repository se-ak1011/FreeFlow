import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { View, type DimensionValue } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { Press } from '@/components/motion';
import { Icon } from '@/components/ui';
import { usePhoto } from '@/lib/photos';
import { coinName } from './coins';
import { useKid } from './kid';
import { Word } from './letters';
import type { Picture } from './pictures';
import { w } from './words';

/** A drawn coin, as big next to the others as in real life. */
const looks: Record<number, { size: number; metal: 'copper' | 'silver' | 'gold'; corners?: number }> = {
  1: { size: 20.3, metal: 'copper' }, 2: { size: 25.9, metal: 'copper' }, 5: { size: 18, metal: 'silver' }, 10: { size: 24.5, metal: 'silver' },
  20: { size: 21.4, metal: 'silver', corners: 7 }, 50: { size: 27.3, metal: 'silver', corners: 7 }, 100: { size: 23.4, metal: 'gold', corners: 12 }, 200: { size: 28.4, metal: 'gold' },
};
const metals = { copper: ['#EBA377', '#B4643A', '#7A3D1E'], silver: ['#F4F5F9', '#BFC4D0', '#767C8C'], gold: ['#FBE38E', '#D9A92F', '#8A6413'] };
function edge(corners: number | undefined, r: number) {
  if (!corners) return `M${50 - r} 50 a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
  const at = Array.from({ length: corners }, (_, i) => ((i / corners) * 2 - 0.5) * Math.PI).map((a) => `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`);
  // The sides of these coins are a little round.
  return `M${at[0]} ${[...at.slice(1), at[0]].map((p) => `A${r * 1.9} ${r * 1.9} 0 0 1 ${p}`).join(' ')} Z`;
}

export function CoinPicture({ coin, scale }: { coin: number; scale: number }) {
  const { size, metal, corners } = looks[coin];
  const [light, mid, dark] = metals[metal];
  const id = `${metal}${coin}`;
  return (
    <Svg width={size * scale} height={size * scale} viewBox="0 0 100 100">
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={light} /><Stop offset="1" stopColor={mid} /></LinearGradient></Defs>
      <Path d={edge(corners, 48)} fill={`url(#${id})`} stroke={dark} strokeWidth={2.5} />
      <Path d={edge(corners, coin >= 100 ? 32 : 41)} fill={coin >= 100 ? '#D5D9E2' : 'none'} stroke={dark} strokeOpacity={0.45} strokeWidth={1.5} />
      <SvgText x={50} y={coin >= 100 ? 61 : 63} fontSize={coin >= 100 ? 31 : 36} fontWeight="bold" textAnchor="middle" fill={dark === metals.silver[2] ? '#3A3F4C' : dark}>{coinName(coin)}</SvgText>
    </Svg>
  );
}

const ink = '#2B2440';
/** Drawing paper: a little warm, never pure white. */
export const paper = '#F7F2E7';
/** A colouring page. Without `onFill` it is only a picture. */
export function Drawing({ picture, fills, size, onFill }: { picture: Picture; fills: Record<number, string>; size: number; onFill?: (area: number) => void }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 300 300">
      {picture.areas.map((d, i) => <Path key={i} d={d} fill={fills[i] ?? paper} stroke={ink} strokeWidth={5} strokeLinejoin="round" onPress={onFill && (() => onFill(i))} />)}
      <G pointerEvents="none">
        {picture.lines?.map((d) => <Path key={d} d={d} fill="none" stroke={ink} strokeWidth={4.5} strokeLinecap="round" />)}
        {picture.dots?.map(([x, y, r]) => <Circle key={`${x} ${y}`} cx={x} cy={y} r={r} fill={ink} />)}
      </G>
    </Svg>
  );
}

/** A picture, video or drawing to open. */
export function Tile({ label, onPress, color, width, height, children }: { label: string; onPress: () => void; color: string; width: DimensionValue; height?: number; children: ReactNode }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width, height, borderRadius: 28, backgroundColor: color, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 10, overflow: 'hidden' }}>
      {children}
    </Press>
  );
}

/** Plays one of the parents' own videos. */
export function Film({ path, height, onEnd, onLeft }: { path: string; height: number; onEnd: () => void; /** So many seconds to go, 0 as long as that isn't known, and null once it is over. */ onLeft: (seconds: number | null) => void }) {
  const source = usePhoto('kids', path);
  // From the first moment, so that nothing covers the beginning.
  const left = useEffectEvent(onLeft);
  useEffect(() => { left(0); return () => left(null); }, []);
  // A renewed link shouldn't start it over.
  const [uri, setUri] = useState<string | null>(null);
  if (source && !uri) setUri(source.uri);
  return uri ? <Player uri={uri} height={height} onEnd={onEnd} onLeft={onLeft} /> : <View style={{ height, alignItems: 'center', justifyContent: 'center' }}><Word words={w('One moment…', 'Un momento…')} size={19} /></View>;
}

function Player({ uri, height, onEnd, onLeft }: { uri: string; height: number; onEnd: () => void; onLeft: (seconds: number | null) => void }) {
  const { colours } = useKid();
  const [failed, setFailed] = useState(false);
  const ended = useEffectEvent(onEnd);
  const left = useEffectEvent(onLeft);
  const player = useVideoPlayer(uri, (p) => { p.play(); });
  useEffect(() => {
    const all = [player.addListener('playToEnd', () => { ended(); left(null); }), player.addListener('statusChange', ({ status }) => setFailed(status === 'error'))];
    return () => all.forEach((l) => l.remove());
  }, [player]);
  useEffect(() => {
    const timer = setInterval(() => {
      const togo = player.duration > 0 ? player.duration - player.currentTime : 0;
      left(player.duration > 0 && togo < 0.5 && !player.playing ? null : togo);
    }, 1000);
    return () => clearInterval(timer);
  }, [player]);
  if (failed) return <View style={{ height, alignItems: 'center', justifyContent: 'center', gap: 8 }}><Icon name="cloud-off" size={40} color={colours.soft} /><Word words={w('This video doesn’t play right now.', 'Este vídeo no se puede ver ahora.')} size={19} align="center" /></View>;
  return <VideoView player={player} style={{ width: '100%', height, borderRadius: 24, backgroundColor: '#000000' }} contentFit="contain" fullscreenOptions={{ enable: false }} allowsPictureInPicture={false} />;
}
