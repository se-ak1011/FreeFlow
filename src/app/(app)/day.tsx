import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { UrgencyDot } from '@/components/badge';
import { Group } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Card, Checkbox, Icon, IconButton, List, Row, Screen, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { Asked } from '@/features/day/asked';
import { useSlotColor } from '@/features/day/card';
import { saveMark } from '@/features/day/api';
import { freeTime, toTime, type Slot } from '@/features/day/plan';
import { SlotSheet, useTickSlot } from '@/features/day/slot-sheet';
import { useDay } from '@/features/day/use-day';
import { useChildren } from '@/features/kids/api';
import { useAction } from '@/lib/data';
import { addDays, dayLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';

/** One day, hour by hour. */
export default function DayPage() {
  const { relationshipId, partner, nameOf } = useCouple();
  const [day, setDay] = useState(today());
  const all = useDay(day);
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const colorOf = useSlotColor();
  const children = useChildren().data ?? [];
  const tickSlot = useTickSlot(day, all);
  const { act, busy } = useAction();
  const [open, setOpen] = useState<Slot | null>(null);
  if (!relationshipId) return <Redirect href="/account" />;
  const { slots, minute } = all;
  const hourOf = (s: Slot) => Math.floor(s.from / 60);
  const nowHour = minute === null ? null : Math.floor(minute / 60);
  const first = Math.min(7, nowHour ?? 7, ...slots.map(hourOf));
  const last = Math.max(20, nowHour ?? 20, ...slots.map(hourOf));
  const skipped = [...all.routine, ...all.tasks, ...all.todos].filter((i) => all.marks.some((m) => m.item_id === i.id && m.state === 'skipped'));
  const move = (by: number) => { tick(); setDay(addDays(day, by)); };

  const line = (s: Slot) => {
    const over = minute !== null && s.to <= minute;
    const known = all.entries.get(s.id);
    const who = s.child ? children.find((c) => c.id === s.child)?.name : s.forKids && children.length ? 'The kids' : s.person ? nameOf(s.person) : null;
    const canTick = s.kind === 'routine' || s.kind === 'task' || s.kind === 'todo';
    return (
      <View key={s.id} style={[styles.slot, { borderLeftColor: colorOf(s), backgroundColor: accent.soft }, (over || s.done) && { opacity: 0.6 }]}>
        <Press accessibilityRole="button" accessibilityLabel={`${toTime(s.from)} ${s.title}`} onPress={() => { tick(); if (known) known.open(); else setOpen(s); }} style={{ flex: 1, minHeight: 40, justifyContent: 'center' }}>
          <T kind="label" style={s.done ? { textDecorationLine: 'line-through' } : null}>{s.title}</T>
          <T kind="small" size={13}>{[`${toTime(s.from)} to ${toTime(s.to)}`, who, s.kind === 'task' || s.kind === 'todo' ? (s.moved ? null : 'fits here') : s.kind === 'routine' && s.moved ? 'moved today' : null].filter(Boolean).join(', ')}</T>
        </Press>
        {s.urgency ? <UrgencyDot value={s.urgency} /> : null}
        {canTick ? <Checkbox small asks={s.kind === 'task'} checked={s.done} label={`${s.done ? 'Not done yet' : 'Done'}: ${s.title}`} onPress={() => tickSlot(s)} /> : null}
      </View>
    );
  };

  return (
    <>
      <Screen title={dayLabel(day)} audience={partner ? `You and ${partner.display_name} share the routine and appointments` : 'Shared once your partner joins'} loads={all.loads}
        action={<View style={{ flexDirection: 'row' }}><IconButton name="chevron-left" label="The day before" onPress={() => move(-1)} /><IconButton name="chevron-right" label="The day after" onPress={() => move(1)} /></View>}>
        {all.isToday ? null : <Button small kind="plain" label="Back to today" onPress={() => setDay(today())} />}
        {all.asked.length ? <Card style={{ gap: space.l }}>{all.asked.map((w) => <Asked key={w.id} want={w} items={children} slots={slots} after={minute ?? 0} />)}</Card> : null}
        {all.allDay.length ? <List>{all.allDay.map((e) => <Row key={e.key} icon="sun" title={e.title} detail="All day" onPress={e.open} />)}</List> : null}
        <Card style={{ gap: 0 }}>
          {Array.from({ length: last - first + 1 }, (_, i) => first + i).map((hour) => {
            const here = slots.filter((s) => hourOf(s) === hour);
            const at = `${String(hour).padStart(2, '0')}:00`;
            // An hour in which something from before still goes on isn't free.
            const taken = slots.some((s) => s.from < hour * 60 && s.to >= hour * 60 + 60);
            return (
              <View key={hour} style={[styles.hour, { borderColor: colors.line }]}>
                <T kind="small" size={13} strong={hour === nowHour} color={hour === nowHour ? accent.strong : colors.muted} style={styles.label}>{at}</T>
                <View style={{ flex: 1, gap: 6 }}>
                  {hour === nowHour ? <View accessible accessibilityLabel={`Now ${toTime(minute!)}`} style={styles.now}><View style={[styles.nowDot, { backgroundColor: accent.strong }]} /><View style={{ flex: 1, height: 2, backgroundColor: accent.strong }} /><T kind="small" size={12} color={accent.strong}>{toTime(minute!)}</T></View> : null}
                  {here.map(line)}
                  {here.length || taken ? null : <Press accessibilityRole="button" accessibilityLabel={`Add something at ${at}`} onPress={() => { tick(); all.calendar.add(day, at); }} style={styles.free}><Icon name="plus" size={15} color={colors.muted} /></Press>}
                </View>
              </View>
            );
          })}
        </Card>
        {all.later.length ? (
          <Group title={all.gentle ? 'Can wait: take it easy today' : 'If there is time left'} note="Tap one to give it a time.">
            <List>{all.later.slice(0, 8).map((l) => <Row key={l.id} title={l.title} onPress={busy ? undefined : () => void act(() => saveMark(relationshipId, { day, item_id: l.id, at: freeTime(slots, minute ?? 0, 30), state: null }))} right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}><UrgencyDot value={l.urgency} /><Icon name="plus" size={18} color={colors.muted} /></View>} />)}</List>
          </Group>
        ) : null}
        {skipped.length ? (
          <Group title="Not today">
            <List>{skipped.map((s) => <Row key={s.id} title={s.title} onPress={busy ? undefined : () => void act(() => saveMark(relationshipId, { day, item_id: s.id, at: null, state: null }))} right={<T kind="small" strong color={accent.strong}>Put back</T>} />)}</List>
          </Group>
        ) : null}
        <Button kind="soft" icon="repeat" label="What comes back every day" onPress={() => router.push('/routine')} />
        <Button kind="soft" icon="plus" label="Add an appointment" onPress={() => all.calendar.add(day)} />
      </Screen>
      {open ? <SlotSheet key={open.id} slot={open} day={day} all={all} onClose={() => setOpen(null)} /> : null}
      {all.sheets}
    </>
  );
}

const useStyles = themed(() => ({
  hour: { flexDirection: 'row', gap: space.s, minHeight: 44, paddingVertical: 6, borderTopWidth: 1 },
  label: { width: 42, paddingTop: 4 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: space.s, borderLeftWidth: 4, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 },
  free: { minHeight: 32, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: 10 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 18 },
  nowDot: { width: 8, height: 8, borderRadius: 4 },
}));
