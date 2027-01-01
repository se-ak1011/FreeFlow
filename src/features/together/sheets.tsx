import { useState } from 'react';
import { View } from 'react-native';
import { Sheet } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { moveBusinessTask } from '@/features/business/api';
import { StartButton } from '@/features/busy/provider';
import { timerName } from '@/features/clock/clock';
import { TimerRow } from '@/features/clock/parts';
import { addTime, stopRing, useClock } from '@/features/clock/store';
import { saveMark } from '@/features/day/api';
import { hourLater, toTime } from '@/features/day/plan';
import { SlotSheet, useTickSlot } from '@/features/day/slot-sheet';
import type { Day } from '@/features/day/use-day';
import { moveTask, saveTask } from '@/features/home/api';
import { useAction } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { howLong, inDay, type Bit } from './days';

/** What can be done with something on the rings, each in one tap. Everything else about it is behind Change. */
export function BitSheet({ bit, day, all, onClose }: { bit: Bit; day: string; all: Day; onClose: () => void }) {
  const { relationshipId, me, partner, couple } = useMine();
  const { act, busy } = useAction();
  const ticking = useTickSlot(day, all);
  const [changing, setChanging] = useState(false);
  const slot = bit.slot!;
  if (changing) return <SlotSheet slot={slot} day={day} all={all} onClose={onClose} />;
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) { success(); onClose(); } };
  const mark = all.marks.find((m) => m.item_id === slot.id);
  const task = slot.kind === 'task' ? all.tasks.find((t) => t.id === slot.id) : undefined;
  const loose = slot.kind === 'task' || slot.kind === 'todo';
  const item = all.startable(slot);
  const later = all.isToday && !slot.done ? hourLater(slot, all.slots.filter((s) => s.id !== slot.id && s.kind === 'event'), all.minute ?? 0) : null;
  const tomorrow = addDays(today(), 1);
  /** Whoever isn't doing it now. */
  const other = task && couple && partner && !task.private_to ? (task.assigned_to === partner.id ? me : partner) : null;
  const give = () => { const { id, title, description, due_on, limit_from, let_go, serious, start_urgency, voice_path } = task!; return saveTask(relationshipId, { id, title, description, due_on, limit_from, let_go, serious, start_urgency, voice_path, assigned_to: other!.id, private_to: null }); };
  return (
    <Sheet title={slot.title} onClose={onClose}>
      <T style={{ textAlign: 'center' }}>{`${toTime(inDay(bit.from))}${slot.open ? '' : `, ${howLong(bit.to - bit.from)}`}${slot.done ? '. Done.' : ''}`}</T>
      {item ? <StartButton item={item} onDone={onClose} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        {slot.kind === 'want' ? null : <Button small kind="soft" icon={slot.done ? 'rotate-ccw' : 'check'} label={slot.done ? 'Not done yet' : 'Done'} onPress={() => { success(); onClose(); void ticking(slot); }} />}
        {later !== null && slot.kind !== 'want' ? <Button small kind="soft" icon="clock" label={`At ${toTime(later)}`} name={`Move it to ${toTime(later)}`} disabled={busy} onPress={() => void run(() => saveMark(relationshipId, { day, item_id: slot.id, at: toTime(later), minutes: mark?.minutes ?? null, state: null }))} /> : null}
        {loose && !slot.done && day < tomorrow ? <Button small kind="soft" icon="sunrise" label="Tomorrow" disabled={busy} onPress={() => void run(async () => {
          await (slot.kind === 'task' ? moveTask : moveBusinessTask)(slot.id, tomorrow);
          // At the same time as today.
          if (mark?.at) await saveMark(relationshipId, { day: tomorrow, item_id: slot.id, at: mark.at, minutes: mark.minutes ?? null, state: null });
        })} /> : null}
        {other && !slot.done ? <Button small kind="soft" icon="user" label={other.id === me.id ? 'I’ll do it' : `Ask ${other.display_name}`} disabled={busy} onPress={() => void run(give)} /> : null}
      </View>
      <Button kind="plain" label="Change it" onPress={() => { tick(); setChanging(true); }} />
    </Sheet>
  );
}

/** A timer that runs: pause it, give it longer, or stop it. */
export function OneTimer({ id, onClose }: { id: string; onClose: () => void }) {
  const timer = useClock().timers.find((t) => t.id === id);
  return (
    <Sheet title={timer ? timerName(timer) : 'Timer'} onClose={onClose}>
      {timer ? <><TimerRow timer={timer} /><Button kind="soft" icon="plus" label="5 more minutes" onPress={() => { tick(); void addTime(id); }} /><Button kind="plain" label="Stop it" onPress={() => { tick(); void stopRing(id); onClose(); }} /></> : <T>It’s done.</T>}
    </Sheet>
  );
}
