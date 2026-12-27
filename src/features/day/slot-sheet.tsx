import { router } from 'expo-router';
import { useState } from 'react';
import { Chips, Sheet, TimeField } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { StartButton } from '@/features/busy/provider';
import { tickTodo } from '@/features/business/todos';
import { useFinishTask } from '@/features/home/finish';
import { MoveSheet } from '@/features/home/move';
import { TaskSheet } from '@/features/home/parts';
import { useAction } from '@/lib/data';
import { success } from '@/lib/haptics';
import type { DayMark } from '@/lib/types';
import { answerWant, saveMark } from './api';
import { toTime, type Slot } from './plan';
import { lengthsWith } from './routine';
import type { Day } from './use-day';

/** Ticking something off, whatever it is. */
export function useTickSlot(day: string, all: Day) {
  const { relationshipId } = useCouple();
  const { act } = useAction();
  const finish = useFinishTask();
  return (slot: Pick<Slot, 'id' | 'title' | 'kind' | 'done'>) => {
    if (slot.kind === 'task') return finish(slot);
    if (slot.kind === 'todo') return tickTodo(slot.id, true);
    const mark = all.marks.find((m) => m.item_id === slot.id);
    return act(() => saveMark(relationshipId, { day, item_id: slot.id, at: mark?.at ?? null, minutes: mark?.minutes ?? null, state: slot.done ? null : 'done' }));
  };
}

/** Something on a day that isn't an appointment: another time for today, or not today. */
export function SlotSheet({ slot, day, all, onClose }: { slot: Slot; day: string; all: Day; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const { act, busy } = useAction();
  const mark = all.marks.find((m) => m.item_id === slot.id);
  const [at, setAt] = useState<string | null>(toTime(slot.from));
  const usual = slot.to - slot.from;
  const [minutes, setMinutes] = useState(usual);
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState(false);
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) { success(); onClose(); } };
  const save = (values: Partial<DayMark>) => run(() => saveMark(relationshipId, { day, item_id: slot.id, at: mark?.at ?? null, minutes: mark?.minutes ?? null, state: mark?.state ?? null, ...values }));
  const task = slot.kind === 'task' ? all.tasks.find((t) => t.id === slot.id) : undefined;
  const want = slot.kind === 'want';
  const todo = slot.kind === 'todo' ? all.todos.find((t) => t.id === slot.id) : undefined;
  const movable = task ? { kind: 'task' as const, id: task.id, title: task.title, due_on: task.due_on } : todo ? { kind: 'todo' as const, id: todo.id, title: todo.title, due_on: todo.due_on } : null;
  if (moving && movable) return <MoveSheet item={movable} onClose={onClose} />;
  if (editing && task) return <TaskSheet initial={task} onClose={onClose} />;
  const item = all.startable(slot);
  const on = all.isToday ? 'today' : 'this day';
  return (
    <Sheet title={slot.title} onClose={onClose}>
      {item ? <StartButton item={item} onDone={onClose} /> : null}
      {slot.kind === 'routine' ? <T kind="small">{slot.moved && !mark?.at ? 'Moved a little to make room for something else.' + (slot.outside ? ' There was nothing free between the times you gave it.' : '') : `This only changes ${on}. The routine stays as it is.`}</T> : null}
      {slot.kind === 'task' || slot.kind === 'todo' ? <T kind="small">{mark?.at ? 'You chose this time.' : 'It’s here because there is room. Give it a time if you like.'}</T> : null}
      <TimeField label={`Time ${on}`} value={at} onChange={setAt} />
      {want ? null : <Chips label={`How long ${on}?`} options={lengthsWith(usual)} value={minutes} onChange={setMinutes} />}
      <Button label="Save this time" busy={busy} disabled={!at || (at === toTime(slot.from) && minutes === usual)}
        onPress={() => void (want ? run(() => answerWant(slot.id, 'yes', at)) : save({ ...(at !== toTime(slot.from) && { at }), ...(minutes !== usual && { minutes }) }))} />
      {mark?.at || mark?.minutes ? <Button kind="soft" label={slot.kind === 'routine' ? 'Back to the usual time' : 'Let the day decide'} busy={busy} onPress={() => void save({ at: null, minutes: null })} /> : null}
      {movable ? <Button kind="soft" icon="calendar" label="Move to another day" onPress={() => setMoving(true)} /> : null}
      {task ? <Button kind="soft" icon="edit-2" label="Edit the to-do" onPress={() => setEditing(true)} /> : null}
      {slot.kind === 'routine' ? <Button kind="soft" icon="repeat" label="Edit the routine" onPress={() => { onClose(); router.push('/routine'); }} /> : null}
      <Button kind="plain" label={`Not ${on}`} busy={busy} onPress={() => void (want ? run(() => answerWant(slot.id, 'no', null)) : save({ state: 'skipped' }))} />
    </Sheet>
  );
}
