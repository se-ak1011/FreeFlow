import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useColors } from '@/components/look';
import { Button, Icon, T } from '@/components/ui';
import { useBusyTimes, useDayStarted, useMarks, useRoutine, useWants } from '@/features/day/api';
import { kidsFromWaking } from '@/features/day/morning';
import { busyOn, routineSlots, toMinute, toTime, wantSlots, type Minute, type Slot } from '@/features/day/plan';
import { today } from '@/lib/dates';
import type { Age } from './ages';
import { headsUp, type HeadsUp } from './heads-up';
import { symbolOf, timeFor } from './symbols';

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

const faceOf = (slot: Pick<Slot, 'picture'>) => symbolOf(slot.picture)?.face ?? '⭐';

/** What comes next, in pictures from left to right. */
export function MyDay({ slots, now, age }: { slots: Slot[]; now: Minute; age: Age }) {
  const colors = useColors();
  const coming = slots.filter((s) => !s.done && s.to > now).slice(0, 4);
  if (!coming.length) return null;
  return (
    <View accessibilityLabel="My day" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10, borderRadius: 28, backgroundColor: colors.surface }}>
      {coming.map((s, i) => (
        <View key={s.id} style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {i ? <Icon name="chevron-right" size={18} color={colors.muted} /> : null}
          <View accessible accessibilityLabel={`${i ? 'Then' : 'Next'}: ${s.title}, ${toTime(s.from)}`} style={{ flexShrink: 1, alignItems: 'center', opacity: i ? 0.75 : 1 }}>
            <T size={i ? 30 : 46} style={{ lineHeight: i ? 40 : 58 }}>{faceOf(s)}</T>
            {age === 'little' ? null : <T kind="small" size={13} color={colors.ink} numberOfLines={1}>{s.title}</T>}
            {age === 'older' ? <T kind="small" size={12.5}>{toTime(s.from)}</T> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

export const words = ({ slot, when }: HeadsUp) => {
  if (slot.kind === 'want') return when === 'after' ? `After this video: ${slot.title}!` : when === 'soon' ? `Nearly time: ${slot.title}!` : `Now: ${slot.title}!`;
  const time = timeFor(slot);
  return when === 'after' ? `After this video it’s time ${time}!` : when === 'soon' ? `Soon it’s time ${time}!` : `It’s time ${time}!`;
};

/** The octopus says what is next. During a video only at the bottom, so that nobody misses the end of it. */
export function Octopus({ up, onSeen }: { up: HeadsUp; onSeen: () => void }) {
  const colors = useColors();
  const small = up.when === 'after';
  // The same in pictures: first this, then that.
  const pictures = <T size={small ? 34 : 60} aria-hidden style={{ lineHeight: small ? 46 : 78 }}>{`${small ? '🎬 ➜ ' : up.when === 'soon' ? '⏳ ➜ ' : ''}${faceOf(up.slot)}`}</T>;
  const face = <T size={small ? 54 : 110} aria-hidden style={{ lineHeight: small ? 70 : 138 }}>🐙</T>;
  if (small) {
    return (
      <Animated.View entering={FadeInDown.duration(400)} accessibilityRole="alert" style={{ position: 'absolute', left: 12, right: 12, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 28, backgroundColor: colors.surface, boxShadow: '0 4px 18px rgba(43, 36, 64, 0.25)' }}>
        {face}
        <View style={{ flex: 1 }}>{pictures}<T strong size={17}>{words(up)}</T></View>
        <Button label="OK" onPress={onSeen} />
      </Animated.View>
    );
  }
  return (
    <Animated.View entering={FadeIn.duration(400)} style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(43, 36, 64, 0.4)' }}>
      <View accessibilityRole="alert" accessibilityViewIsModal style={{ width: '100%', maxWidth: 440, alignItems: 'center', gap: 12, padding: 24, borderRadius: 36, backgroundColor: colors.surface }}>
        {face}
        {pictures}
        <T kind="heading" size={25} style={{ textAlign: 'center' }}>{words(up)}</T>
        <Button icon="check" label="OK" onPress={onSeen} />
      </View>
    </Animated.View>
  );
}
