import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import { useRoom } from '../honeycomb';
import { useKid } from '../kid';
import { Speaker, Word } from '../letters';
import type { Words } from '../words';
import { litPath, moonOn, type Moon } from './moon';
import { RealPhoto } from './real-photo';

/** The dark seas that can be seen without a telescope, roughly where they are. */
const seas = [[38, 28, 11, 9], [58, 33, 7, 7], [65, 42, 8, 6], [77, 38, 5, 6], [76, 52, 5, 6], [27, 48, 10, 15], [40, 64, 8, 6]] as const;
export function MoonPicture({ moon, size, still }: { moon: Moon; size: number; /** Small: only its shape. */ still?: boolean }) {
  const d = litPath(moon);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Circle cx={50} cy={50} r={48} fill="#39415A" />
      <Path d={d} fill="#EEE8D8" />
      {still ? null : <><Defs><ClipPath id="lit"><Path d={d} /></ClipPath></Defs><G clipPath="url(#lit)">{seas.map(([x, y, a, b]) => <Path key={`${x}${y}`} d={`M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0Z`} fill="#CFC8B8" fillOpacity={0.75} />)}</G></>}
    </Svg>
  );
}
const stars = [[7, 12, 2], [18, 70, 3], [30, 20, 2], [44, 85, 2], [55, 10, 3], [68, 78, 2], [80, 18, 2], [92, 62, 3], [88, 88, 2], [4, 45, 2]] as const;
const days = ['Sunday/domingo', 'Monday/lunes', 'Tuesday/martes', 'Wednesday/miércoles', 'Thursday/jueves', 'Friday/viernes', 'Saturday/sábado'].map((d) => { const [en, es] = d.split('/'); return { en, es }; });

/** Tonight's real moon, and how it goes on. */
export function MoonPage() {
  const { colours } = useKid();
  const { width, height, wide } = useRoom();
  const today = new Date();
  const moon = moonOn(today);
  // The sky is dark in every look.
  const night = '#F1EFEA';
  const week = Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i));
  const line = (words: Words) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Speaker words={words} size={46} color={colours.dark ? undefined : '#C9A95C'} label={`Say: ${words.en}`} /><View style={{ flexShrink: 1 }}><Word words={words} size={20} color={night} /></View></View>;
  const each = Math.min(92, (width - 48) / 7);
  return (
    <View style={{ borderRadius: 32, overflow: 'hidden', padding: 24, gap: 26, backgroundColor: '#232940', minHeight: wide ? height - 10 : undefined, justifyContent: 'center' }}>
      {stars.map(([x, y, r]) => <View key={`${x}${y}`} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: r, height: r, borderRadius: r, backgroundColor: night, opacity: 0.6 }} />)}
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: wide ? 60 : 24 }}>
        <View><MoonPicture moon={moon} size={wide ? Math.min(340, height * 0.5) : Math.min(250, width * 0.62)} /><View style={{ position: 'absolute', right: -26, bottom: -8 }}><RealPhoto about="moon" size={96} /></View></View>
        <View style={{ gap: 18, maxWidth: 420 }}><Word words={moon.name} size={34} color={night} header />{line(moon.note)}{line(moon.when)}</View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
        {week.map((day, i) => {
          const name = days[day.getDay()];
          const there = moonOn(day);
          return (
            <View key={i} accessible accessibilityLabel={`${name.en}: ${there.name.en}`} style={{ width: each, alignItems: 'center', gap: 7 }}>
              <MoonPicture still moon={there} size={each * 0.62} />
              <Word words={{ en: name.en.slice(0, 3), es: name.es.slice(0, 3) }} size={14} color={night} align="center" />
            </View>
          );
        })}
      </View>
    </View>
  );
}
