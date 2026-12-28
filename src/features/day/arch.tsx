import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { Icon, useLook } from '@/components/ui';
import { signOf } from '@/features/calendar/picture';
import { spaceOfSlot } from '@/features/spaces/of';
import type { Slot } from './plan';
import { along, archLine, archTall, beside, moonAt, onArch, skyAt, starsAt, stretches } from './sky';

export const kindOf = { event: 'event', work: 'event', task: 'task', todo: 'todo', routine: 'reminder', want: 'event' } as const;
const dot = 6.6;

const stars = [[8, 6, 0.5], [17, 15, 0.35], [24, 4, 0.4], [35, 9, 0.3], [44, 3, 0.5], [57, 5, 0.35], [66, 11, 0.45], [75, 4, 0.35], [84, 9, 0.5], [93, 5, 0.35], [96, 18, 0.4], [4, 20, 0.3], [30, 20, 0.3], [71, 20, 0.3], [50, 13, 0.3]];

/** The day as an arch from morning to night, on a sky with the light of this moment. The sun, or the moon, is where the day is now, and what is planned lies along the way. */
export function Arch({ minute, slots, next, middle, children }: { minute: number; slots: Slot[]; /** The one that lights up. */ next?: string; /** Under the arch. */ middle: ReactNode; children?: ReactNode }) {
  const { corner, accents } = useLook();
  const spots = beside(slots.map((s) => along(s.from)));
  const { top, low } = skyAt(minute);
  const here = along(minute);
  // Just inside the arch, so that what is planned now doesn't cover it.
  const [x, y] = [50, 38].map((middle, i) => middle + (onArch(here)[i] - middle) * 0.8);
  const moon = moonAt(minute);
  const starry = starsAt(minute);
  return (
    <View testID="sky" style={{ borderRadius: Math.min(corner, 20), overflow: 'hidden', backgroundColor: top, backgroundImage: `linear-gradient(180deg, ${top}, ${low})`, paddingBottom: 6 }}>
      <View style={{ width: '100%', aspectRatio: 100 / archTall }}>
        {/* Taller than the arch, so that the light of a low sun has no edge. */}
        <Svg width="100%" height={undefined} viewBox={`0 0 100 ${archTall + 14}`} style={{ position: 'absolute', top: 0, left: 0, right: 0, aspectRatio: 100 / (archTall + 14) }}>
          <Defs>
            <RadialGradient id="shine" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={moon ? '#D9CCFF' : '#FFE3A6'} stopOpacity={moon ? 0.4 : 0.6} />
              <Stop offset="1" stopColor={moon ? '#D9CCFF' : '#FFE3A6'} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {starry ? stars.map(([a, b, r]) => <Circle key={a} cx={a} cy={b} r={r} fill="#FFFFFF" opacity={starry * 0.8} />) : null}
          <Circle cx={x} cy={y} r={15} fill="url(#shine)" />
          {stretches.map((s) => <Path key={s.id} d={archLine(s.from + (s.from ? 0.008 : 0), s.to - (s.to < 1 ? 0.008 : 0))} fill="none" stroke={s.light} strokeOpacity={0.35} strokeWidth={1.5} strokeLinecap="round" />)}
          {stretches.filter((s) => here > s.from + 0.008).map((s) => <Path key={s.id} d={archLine(s.from + (s.from ? 0.008 : 0), Math.min(here, s.to - (s.to < 1 ? 0.008 : 0)))} fill="none" stroke={s.light} strokeWidth={1.5} strokeLinecap="round" />)}
          {moon ? <Path d={`M${x + 1.2} ${y - 3.6}A3.8 3.8 0 1 0 ${x + 3.6} ${y + 1.4}A3.1 3.1 0 0 1 ${x + 1.2} ${y - 3.6}Z`} fill="#F1EAFF" /> : <Circle cx={x} cy={y} r={3.6} fill="#FFDD94" />}
        </Svg>
        {slots.map((s, i) => {
          const [a, b] = onArch(spots[i]);
          const over = s.done || s.to <= minute;
          return (
            <View key={s.id} aria-hidden style={{ position: 'absolute', left: `${a - dot / 2}%`, top: `${((b - dot / 2) / archTall) * 100}%`, width: `${dot}%`, aspectRatio: 1, borderRadius: 99, alignItems: 'center', justifyContent: 'center', backgroundColor: accents[spaceOfSlot(s)].fill, borderWidth: 1.5, borderColor: over ? 'rgba(255, 255, 255, 0.45)' : '#FFFFFF', ...(s.id === next && { zIndex: 1, transform: [{ scale: 1.3 }], boxShadow: '0 0 0 2px rgba(255, 255, 255, 0.55), 0 0 12px 4px rgba(255, 255, 255, 0.7)' }) }}>
              <Icon name={signOf({ title: s.title, source: { kind: kindOf[s.kind] } as never })} size={11} color={over ? 'rgba(255, 255, 255, 0.6)' : '#FFFFFF'} />
            </View>
          );
        })}
        <View style={styles.middle}>{middle}</View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ middle: { position: 'absolute', left: '20%', right: '20%', bottom: 2, alignItems: 'center' } });
