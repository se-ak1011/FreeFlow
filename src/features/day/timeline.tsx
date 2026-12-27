import { View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { Avatar } from '@/components/account-button';
import { UrgencyDot } from '@/components/badge';
import { themed, useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Checkbox, Icon, T, useAccent } from '@/components/ui';
import { useChildren } from '@/features/kids/api';
import { tick } from '@/lib/haptics';
import { useSlotColor } from './card';
import { layoutDay, perMinute, toTime, type Minute, type Slot } from './plan';
import type { Day, Stretch } from './use-day';

const step = 15;

/** A day from top to bottom: what takes longer is taller. The end of your own appointments can be pulled down, and the rest moves along. */
export function Timeline({ slots, all, held, onOpen, onTick, onAdd, onStretch, onLetGo }: {
  slots: Slot[]; all: Day; /** What is being pulled right now. */ held?: string;
  onOpen: (slot: Slot) => void; onTick: (slot: Slot) => void; onAdd: (time: string) => void; onStretch: (stretch: Stretch | null) => void; onLetGo: (slot: Slot, to: Minute) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const colorOf = useSlotColor();
  const children = useChildren().data ?? [];
  const { minute } = all;
  const nowHour = minute === null ? null : Math.floor(minute / 60);
  const first = Math.min(7, nowHour ?? 7, ...slots.map((s) => Math.floor(s.from / 60)));
  const last = Math.max(21, (nowHour ?? 20) + 1, ...slots.map((s) => Math.ceil(s.to / 60)));
  const { places, y, height } = layoutDay(slots, first * 60, last * 60);
  // Always in the same order, whatever moves: something that changes places on the page lets go of the finger.
  const drawn = slots.map((s, i) => ({ s, i })).sort((a, b) => a.s.id.localeCompare(b.s.id));
  return (
    <GestureHandlerRootView style={{ height: height + 14 }}>
      {Array.from({ length: last - first }, (_, i) => first + i).map((hour) => {
        const at = toTime(hour * 60);
        const free = !slots.some((s) => s.from < hour * 60 + 60 && s.to > hour * 60);
        return (
          <View key={hour} style={[styles.hour, { top: y(hour * 60), height: y(hour * 60 + 60) - y(hour * 60), borderColor: colors.line }]}>
            <T kind="small" size={13} strong={hour === nowHour} color={hour === nowHour ? accent.strong : colors.muted} style={styles.label}>{minute !== null && Math.abs(y(minute) - y(hour * 60)) < 20 ? '' : at}</T>
            {free ? <Press accessibilityRole="button" accessibilityLabel={`Add something at ${at}`} onPress={() => { tick(); onAdd(at); }} style={styles.free}><Icon name="plus" size={15} color={colors.muted} /></Press> : null}
          </View>
        );
      })}
      <View style={styles.board}>
        {drawn.map(({ s, i }) => {
          const { top, height: tall, column, columns } = places[i];
          const running = all.running.includes(all.entries.get(s.id)?.id ?? s.id);
          const over = minute !== null && s.to <= minute && !running;
          const low = tall < 52;
          // Side by side there is only room for what it is and whose.
          const slim = columns > 1 && low;
          const who = s.child ? children.find((c) => c.id === s.child)?.name : s.forKids && children.length ? 'The kids' : null;
          const time = `${toTime(s.from)} to ${toTime(s.to)}`;
          const said = [running ? 'busy with it now' : null, low ? toTime(s.from) : time, who, s.clash ? `at the same time as ${s.clash}` : s.outside ? 'outside its usual times' : s.kind === 'routine' && s.moved ? 'moved today' : (s.kind === 'task' || s.kind === 'todo') && !s.moved && !low ? 'fits here' : null].filter(Boolean).join(', ');
          const ends = all.entries.get(s.id)?.ends;
          return (
            <View key={s.id} testID={`slot ${s.title}`} style={[styles.slot, { top: top + 1, height: tall - 2, left: `${(column / columns) * 100}%`, width: `${100 / columns}%`, borderLeftColor: colorOf(s) }, { backgroundColor: accent.soft }, (held === s.id || running) && { borderColor: accent.strong, zIndex: 2 }]}>
              <View style={[styles.inside, (over || s.done) && { opacity: 0.6 }]}>
                <Press accessibilityRole="button" accessibilityLabel={`${toTime(s.from)} ${s.title}`} onPress={() => { tick(); onOpen(s); }} style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: tall > 80 || (low && !slim) ? 'flex-start' : 'center', ...(low && !slim && { flexDirection: 'row', alignItems: 'center', gap: 8 }) }}>
                  <T kind="label" size={slim ? 13 : 14.5} numberOfLines={low && !slim ? 1 : 2} style={[{ flexShrink: 1 }, s.done && { textDecorationLine: 'line-through' }]}>{s.title}</T>
                  {slim ? null : <T kind="small" size={12.5} numberOfLines={low ? 1 : 2} color={s.clash ? colors.danger : undefined} style={low && { flexShrink: 1000 }}>{said}</T>}
                </Press>
                {s.urgency && !slim ? <UrgencyDot value={s.urgency} /> : null}
                {s.person ? <Avatar id={s.person} size={slim ? 18 : 22} /> : null}
                {s.kind === 'routine' || s.kind === 'task' || s.kind === 'todo' ? <Checkbox small asks={s.kind === 'task'} checked={s.done} label={`${s.done ? 'Not done yet' : 'Done'}: ${s.title}`} onPress={() => onTick(s)} /> : null}
              </View>
              {ends ? <Handle slot={s} color={colorOf(s)} onStretch={onStretch} onLetGo={onLetGo} /> : null}
            </View>
          );
        })}
      </View>
      {minute === null ? null : (
        <View accessible accessibilityLabel={`Now ${toTime(minute)}`} style={[styles.now, { top: y(minute) - 9 }]}>
          <T kind="small" size={12} strong color={accent.strong} style={{ width: 40, backgroundColor: colors.surface }}>{toTime(minute)}</T>
          <View style={[styles.nowDot, { backgroundColor: accent.strong }]} /><View style={{ flex: 1, height: 2, backgroundColor: accent.strong, opacity: 0.7 }} />
        </View>
      )}
    </GestureHandlerRootView>
  );
}

/** The lower edge of an appointment, to pull it longer or shorter by a quarter of an hour at a time. */
function Handle({ slot, color, onStretch, onLetGo }: { slot: Slot; color: string; onStretch: (stretch: Stretch | null) => void; onLetGo: (slot: Slot, to: Minute) => void }) {
  const styles = useStyles();
  const from = useSharedValue(slot.to);
  const to = useSharedValue(slot.to);
  const limit = (minute: Minute) => Math.min(24 * 60 - step, Math.max(slot.from + step, Math.round(minute / step) * step));
  const pulled = (by: number) => (Math.abs(by) < 6 ? from.get() : limit(from.get() + by / perMinute));
  const drag = Gesture.Pan().runOnJS(true).minDistance(0)
    .onStart(() => { from.set(slot.to); to.set(slot.to); tick(); })
    .onUpdate((e) => {
      const next = pulled(e.translationY);
      if (next === to.get()) return;
      to.set(next);
      tick();
      onStretch({ id: slot.id, to: next });
    })
    // While the day is being drawn again a move can go missing, so where the finger lets go is what counts.
    .onEnd((e) => { const end = pulled(e.translationY); if (end !== from.get()) onLetGo(slot, end); else if (to.get() !== end) onStretch(null); })
    .onFinalize((_, whole) => { if (!whole) onStretch(null); });
  return (
    <GestureDetector gesture={drag}>
      <View accessible accessibilityRole="adjustable" accessibilityLabel={`Until when: ${slot.title}`} accessibilityValue={{ text: toTime(slot.to) }} testID={`pull ${slot.title}`}
        accessibilityActions={[{ name: 'increment', label: '15 minutes longer' }, { name: 'decrement', label: '15 minutes shorter' }]}
        onAccessibilityAction={(e) => onLetGo(slot, limit(slot.to + (e.nativeEvent.actionName === 'increment' ? step : -step)))} style={styles.pull}>
        <View style={[styles.grip, { backgroundColor: color }]} />
      </View>
    </GestureDetector>
  );
}

const useStyles = themed(() => ({
  hour: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', borderTopWidth: 1 },
  label: { width: 46, paddingTop: 2 },
  free: { flex: 1, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 10 },
  board: { position: 'absolute', top: 0, bottom: 0, left: 48, right: 0, pointerEvents: 'box-none' },
  slot: { position: 'absolute', borderWidth: 1.5, borderLeftWidth: 4, borderColor: 'transparent', borderRadius: 10, overflow: 'visible' },
  inside: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3, paddingLeft: 9, paddingRight: 8, overflow: 'hidden' },
  pull: { position: 'absolute', left: '25%', right: '25%', bottom: -11, height: 26, alignItems: 'center', justifyContent: 'center', touchAction: 'none' },
  grip: { width: 38, height: 6, borderRadius: 3 },
  now: { position: 'absolute', left: 0, right: 0, height: 18, flexDirection: 'row', alignItems: 'center', gap: 2, pointerEvents: 'none' },
  nowDot: { width: 8, height: 8, borderRadius: 4 },
}));
