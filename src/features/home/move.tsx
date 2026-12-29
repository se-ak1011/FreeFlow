import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DateField, Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { moveBusinessTask } from '@/features/business/api';
import { useAction } from '@/lib/data';
import { dayLabel, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { moveTask } from './api';
import { daysToMove } from './limits';
import { isDeadline } from './serious';

export interface Movable { kind: 'task' | 'todo'; id: string; title: string; due_on: string | null; serious?: boolean | null; let_go?: boolean }

export function dueText(day: string) {
  return day < today() ? `Overdue, ${dayLabel(day)}` : `Due ${dayLabel(day).replace(/^(Today|Tomorrow)$/, (w) => w.toLowerCase())}`;
}

/** Gives a to-do another day. Then it isn't there until that day; of a deadline, only the last day changes. */
export function useMove(item: Movable, onDone: () => void) {
  const { act, busy } = useAction();
  const move = async (day: string | null) => { if (await act(() => (item.kind === 'task' ? moveTask : moveBusinessTask)(item.id, day, isDeadline({ ...item, due_on: day })))) { success(); onDone(); } };
  return { move, busy };
}

/** Another day in one tap, right where someone looks at it. */
export function MoveRow({ item, onMore, onDone }: { item: Movable; onMore: () => void; onDone: () => void }) {
  const { move, busy } = useMove(item, onDone);
  return (
    <View style={{ gap: 8 }}>
      <T kind="label">Move it to</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {daysToMove(null).filter((d) => d.day > today()).map((d) => <Button key={d.label} small kind="soft" label={d.label} disabled={busy} onPress={() => void move(d.day)} />)}
        <Button small kind="soft" icon="calendar" label="Another day" disabled={busy} onPress={onMore} />
      </View>
    </View>
  );
}

/** Brings a to-do forward or puts it off, in one tap. */
export function MoveSheet({ item, choose, onClose }: { item: Movable; /** Straight to the calendar. */ choose?: boolean; onClose: () => void }) {
  const [choosing, setChoosing] = useState(Boolean(choose));
  const { move, busy } = useMove(item, onClose);
  const last = isDeadline(item);
  return (
    <Sheet title={last ? 'Until when?' : 'Move it to'} onClose={onClose}>
      <T>{item.title}{item.due_on ? `. ${dueText(item.due_on)}.` : ''}</T>
      {daysToMove(item.due_on).map((d) => <Button key={d.label} kind="soft" label={d.label} disabled={busy} onPress={() => void move(d.day)} />)}
      {choosing ? <DateField label="Which day?" value={null} onChange={(day) => { if (day) void move(day); }} /> : <Button kind="soft" icon="calendar" label="Another day" disabled={busy} onPress={() => setChoosing(true)} />}
      {item.due_on && !last ? <Button kind="plain" label="Any other day" disabled={busy} onPress={() => void move(null)} /> : null}
    </Sheet>
  );
}

/** When it is due. Tap it to move it. */
export function DueChip({ item, tight }: { item: Movable; tight?: boolean }) {
  const accent = useAccent();
  const [open, setOpen] = useState(false);
  const text = item.due_on ? dueText(item.due_on) : 'Any day';
  return (
    <>
      <Press accessibilityRole="button" accessibilityLabel={`${text}. Move ${item.title}`} hitSlop={6} onPress={() => { tick(); setOpen(true); }} style={[styles.chip, tight && { minHeight: 24 }]}>
        <Icon name="calendar" size={12.5} color={accent.strong} />
        <T kind="small" size={tight ? 12 : 13.5} color={accent.strong}>{text}</T>
      </Press>
      {open ? <MoveSheet item={item} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({ chip: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', minHeight: 30 } });
