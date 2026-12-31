import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { T } from '@/components/ui';
import { useBusyTimes, useDayStarted, useMarks, useRoutine, useWants } from '@/features/day/api';
import { kidsFromWaking } from '@/features/day/morning';
import { busyOn, routineSlots, toMinute, toTime, wantSlots, type Minute, type Slot } from '@/features/day/plan';
import { today } from '@/lib/dates';
import type { Age } from './ages';
import { headsUp, type HeadsUp } from './heads-up';
import { Pic } from './glyph';
import { Pill } from './honeycomb';
import { useKid } from './kid';
import { Word } from './letters';
import { symbolOf, timeFor, wordsOf } from './symbols';
import { w, type Words } from './words';

/** What a child has on today: their part of the routine, and what a parent said yes to. */
export function useMyDay(childId: string, relationshipId: string): Slot[] {
  const day = today();
  const routine = (useRoutine().data ?? []).filter((r) => r.for_kids && (!r.child_id || r.child_id === childId));
  const wants = (useWants().data ?? []).filter((w) => w.child_id === childId && w.day === day);
  const busy = busyOn(useBusyTimes(relationshipId).data ?? [], day);
  const marks = useMarks(day).data ?? [];
  const up = useDayStarted(relationshipId, day).data;
  return [...routineSlots(day, kidsFromWaking(routine, marks, day, up ? toMinute(up) : null), marks, busy, busy), ...wantSlots(wants)].sort((a, b) => a.from - b.from);
}

/** Which heads-up there is to show, and a way to say it was seen. */
export function useHeadsUp(slots: Slot[], now: Minute, video: { ends: Minute | null } | null) {
  const day = today();
  const [seen, setSeen] = useState<{ day: string; keys: ReadonlySet<string> }>({ day, keys: new Set() });
  const keys = seen.day === day ? seen.keys : new Set<string>();
  const next = headsUp(slots, now, video, keys);
  return { next, seen: () => next && setSeen({ day, keys: new Set([...keys, next.key]) }) };
}

const glyphOf = (slot: Pick<Slot, 'picture'>) => symbolOf(slot.picture)?.glyph ?? 'star';

/** What comes next, in pictures from left to right. */
export function MyDay({ slots, now, age }: { slots: Slot[]; now: Minute; age: Age }) {
  const { colours } = useKid();
  const coming = slots.filter((s) => !s.done && s.to > now).slice(0, 4);
  if (!coming.length) return null;
  return (
    <View accessibilityLabel="My day" style={{ alignSelf: 'center', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 18, borderRadius: 30, backgroundColor: colours.cell }}>
      {coming.map((s, i) => (
        <View key={s.id} style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {i ? <Pic name="next" size={14} color={colours.soft} /> : null}
          <View accessible accessibilityLabel={`${i ? 'Then' : 'Next'}: ${s.title}, ${toTime(s.from)}`} style={{ flexShrink: 1, alignItems: 'center', opacity: i ? 0.7 : 1 }}>
            <Pic name={glyphOf(s)} size={i ? 28 : 40} color={i ? colours.soft : colours.c[3]} />
            {age === 'little' && i ? null : <Word words={wordsOf(s)} size={13.5} align="center" lines={1} />}
            {age === 'older' ? <T kind="small" size={12.5} color={colours.soft}>{toTime(s.from)}</T> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

export function words({ slot, when }: HeadsUp): Words {
  if (slot.kind === 'want') {
    const { en, es } = wordsOf(slot);
    return when === 'after' ? w(`After this video: ${en}!`, `Después de este vídeo: ¡${es}!`) : when === 'soon' ? w(`Nearly time: ${en}!`, `Ya casi: ¡${es}!`) : w(`Now: ${en}!`, `Ahora: ¡${es}!`);
  }
  const { en, es } = timeFor(slot);
  return when === 'after' ? w(`After this video it’s time ${en}!`, `Después de este vídeo es hora ${es}`) : when === 'soon' ? w(`Soon it’s time ${en}!`, `Pronto será hora ${es}`) : w(`It’s time ${en}!`, `¡Es hora ${es}!`);
}

/** Says what is next. During a video only at the bottom, so that nobody misses the end of it. */
export function NextUp({ up, onSeen }: { up: HeadsUp; onSeen: () => void }) {
  const { colours } = useKid();
  const small = up.when === 'after';
  const size = small ? 40 : 74;
  // The same in pictures: first this, then that.
  const pictures = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {up.when === 'now' ? null : <><Pic name={small ? 'video' : 'clock'} size={size * 0.7} color={colours.soft} /><Pic name="next" size={size * 0.35} color={colours.soft} /></>}
      <Pic name={glyphOf(up.slot)} size={size} color={colours.c[1]} />
    </View>
  );
  const ok = <Pill words={w('OK', 'Vale')} glyph="check" on onPress={onSeen} />;
  if (small) {
    return (
      <Animated.View entering={FadeInDown.duration(400)} accessibilityRole="alert" style={{ position: 'absolute', left: 12, right: 12, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 30, backgroundColor: colours.cell, boxShadow: '0 4px 18px rgba(46, 53, 54, 0.25)' }}>
        {pictures}
        <View style={{ flex: 1 }}><Word words={words(up)} size={17} /></View>
        {ok}
      </Animated.View>
    );
  }
  return (
    <Animated.View entering={FadeIn.duration(400)} style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(30, 34, 46, 0.45)' }}>
      <View accessibilityRole="alert" accessibilityViewIsModal style={{ width: '100%', maxWidth: 440, alignItems: 'center', gap: 20, padding: 28, borderRadius: 36, backgroundColor: colours.cell }}>
        {pictures}
        <Word words={words(up)} size={25} align="center" header />
        {ok}
      </View>
    </Animated.View>
  );
}
