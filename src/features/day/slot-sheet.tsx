import { router } from 'expo-router';
import { useState } from 'react';
import { Chips, Sheet, TimeField } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { StartButton } from '@/features/busy/provider';
import { tickTodo } from '@/features/business/todos';
import { keepTo } from '@/features/home/api';
import { useFinishTask } from '@/features/home/finish';
import { MoveRow, MoveSheet } from '@/features/home/move';
import { isDeadline } from '@/features/home/serious';
import { TaskSheet } from '@/features/home/parts';
import { useAction } from '@/lib/data';
import { success } from '@/lib/haptics';
import type { DayMark } from '@/lib/types';
import { answerWant, saveMark } from './api';
import { toTime, type Loose, type Slot } from './plan';
import { lengthsOrNot } from './routine';
import type { Day } from './use-day';

/** Ticking something off, whatever it is. */
export function useTickSlot(day: string, all: Day) {
  const { relationshipId } = useMine();
  const { act } = useAction();
  const finish = useFinishTask();
  return (slot: Pick<Slot, 'id' | 'title' | 'kind' | 'done'>) => {
    if (slot.kind === 'task') return finish(slot);
    if (slot.kind === 'todo') return tickTodo(slot.id, true);
    const mark = all.marks.find((m) => m.item_id === slot.id);
    return act(() => saveMark(relationshipId, { day, item_id: slot.id, at: mark?.at ?? null, minutes: mark?.minutes ?? null, state: slot.done ? null : 'done' }));
  };
}

/** Something without a time, to look at. Its hours are never shown. */
export const asSlot = ({ today: _, due: __, ...item }: Loose): Slot => ({ ...item, from: 0, to: 30, done: false, open: true });

/** Something on a day that isn't an appointment: another time for that day, or none, or not that day. */
export function SlotSheet({ slot, day, all, onClose }: { slot: Slot; day: string; all: Day; onClose: () => void }) {
  const { relationshipId, me, partner, couple } = useMine();
  const { act, busy } = useAction();
  const mark = all.marks.find((m) => m.item_id === slot.id);
  const loose = slot.kind === 'task' || slot.kind === 'todo' || Boolean(all.routine.find((r) => r.id === slot.id)?.any_time);
  // Nobody has to say when, or how long it takes.
  const [timeNow, lengthNow] = [loose && !mark?.at ? null : toTime(slot.from), slot.open ? mark?.minutes ?? null : slot.to - slot.from];
  const [at, setAt] = useState<string | null>(timeNow);
  const [minutes, setMinutes] = useState<number | null>(lengthNow);
  const changed = at !== timeNow || minutes !== lengthNow;
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState(false);
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) { success(); onClose(); } };
  const save = (values: Partial<DayMark>) => run(() => saveMark(relationshipId, { day, item_id: slot.id, at: mark?.at ?? null, minutes: mark?.minutes ?? null, state: mark?.state ?? null, ...values }));
  const task = slot.kind === 'task' ? all.tasks.find((t) => t.id === slot.id) : undefined;
  const daily = slot.kind === 'routine' ? all.routine.find((r) => r.id === slot.id) : undefined;
  const kept = Boolean((task ?? daily)?.private_to);
  // What the other one wrote down, or does, stays with both. So does what the kids hear about.
  const mayKeep = couple && partner && (task ? task.created_by === me.id && (!task.assigned_to || task.assigned_to === me.id) : daily && !daily.for_kids);
  const want = slot.kind === 'want';
  const todo = slot.kind === 'todo' ? all.todos.find((t) => t.id === slot.id) : undefined;
  const movable = task ? { ...task, kind: 'task' as const } : todo ? { ...todo, kind: 'todo' as const } : null;
  // Someone added it to the day. Without it, it is back in its banner.
  const last = Boolean(movable && isDeadline(movable));
  if (moving && movable) return <MoveSheet choose item={movable} onClose={onClose} />;
  if (editing && task) return <TaskSheet initial={task} onClose={onClose} />;
  const item = all.startable(slot);
  const on = all.isToday ? 'today' : 'this day';
  return (
    <Sheet title={slot.title} onClose={onClose}>
      {item ? <StartButton item={item} onDone={onClose} /> : null}
      {slot.kind === 'routine' && !loose ? <T kind="small">{slot.moved && !mark?.at ? 'Moved a little to make room for something else.' + (slot.outside ? ' There was nothing free between the times you gave it.' : '') : `This only changes ${on}. The routine stays as it is.`}</T> : null}
      {slot.kind === 'task' || slot.kind === 'todo' ? <T kind="small">{last ? 'You added it to your day. Taken off, it’s back in its banner.' : mark?.at ? 'You chose this time.' : 'Any time is fine. It doesn’t need one.'}</T> : null}
      {movable && !last ? <MoveRow item={movable} onMore={() => setMoving(true)} onDone={onClose} /> : null}
      <TimeField label={`Time ${on}${want ? '' : ' (optional)'}`} value={at} onChange={setAt} />
      {want ? null : <Chips label="How long? (optional)" options={lengthsOrNot(lengthNow)} value={minutes} onChange={setMinutes} />}
      {changed && (at || loose) ? <Button label="Save" busy={busy} onPress={() => void (want ? run(() => answerWant(slot.id, 'yes', at))
        // Without its time it is still for this day.
        : save({ ...(at !== timeNow && { at, ...(loose && { state: at ? null : 'today' as const }) }), ...(minutes !== lengthNow && { minutes }) }))} /> : null}
      {!loose && (mark?.at || mark?.minutes) ? <Button kind="soft" label="Back to the usual time" busy={busy} onPress={() => void save({ at: null, minutes: null })} /> : null}
      {mayKeep || kept ? <Button kind="soft" icon={kept ? 'users' : 'lock'} label={kept ? `Share it with ${partner?.display_name ?? 'your partner'}` : 'Keep it to me'} busy={busy} onPress={() => void run(() => keepTo(task ? 'task' : 'routine', slot.id, kept ? null : me.id))} /> : null}
      {task ? <Button kind="soft" icon="edit-2" label="Edit the to-do" onPress={() => setEditing(true)} /> : null}
      {slot.kind === 'routine' ? <Button kind="soft" icon="repeat" label="Edit the routine" onPress={() => { onClose(); router.push('/routine'); }} /> : null}
      <Button kind="plain" label={last ? `Take it off ${on}` : `Not ${on}`} busy={busy} onPress={() => void (want ? run(() => answerWant(slot.id, 'no', null)) : save(last ? { at: null, minutes: null, state: null } : { state: 'skipped' }))} />
    </Sheet>
  );
}
