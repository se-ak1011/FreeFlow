import { View } from 'react-native';
import { Sheet } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useCouple, useMine } from '@/features/account/session';
import { useOpenTasks } from '@/features/dashboard/data';
import { useFinishTask } from '@/features/home/finish';
import { useAction } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { saveMark, useMarks, useRoutine } from './api';
import { Fit } from './now';
import { useMorning } from './use-morning';
import { leftOf, type Left } from './yesterday';

/** What is still open from yesterday, such as a bedtime someone fell asleep in, and what to say about it. */
export function useLeft() {
  const { me } = useCouple();
  const { relationshipId } = useMine();
  const { act, busy } = useAction();
  const finish = useFinishTask();
  const day = addDays(today(), -1);
  const [marks, routine, tasks, { known }] = [useMarks(day).data ?? [], useRoutine().data ?? [], useOpenTasks().data ?? [], useMorning()];
  const items = leftOf(day, routine, marks, tasks, me.id, known.some((m) => m.day === day));
  const mark = (list: Left[], state: 'done' | 'skipped') => act(() => Promise.all(list.map(({ id }) => {
    const was = marks.find((m) => m.item_id === id);
    return saveMark(relationshipId, { day, item_id: id, at: was?.at ?? null, minutes: was?.minutes ?? null, state });
  })));
  return {
    items, busy,
    done: async (list: Left[]) => {
      tick();
      const routine_ = list.filter((l) => l.kind === 'routine');
      if (routine_.length && await mark(routine_, 'done')) success();
      // One after the other: each has its own way to finish.
      for (const l of list) if (l.kind === 'task') await finish(l);
    },
    /** Nobody asks again. A to-do is still on the list. */
    leave: (list: Left[]) => { tick(); void mark(list, 'skipped'); },
  };
}

/** Each with a circle to tick it off, or all at once. */
export function LeftList({ of }: { of: ReturnType<typeof useLeft> }) {
  const { items, busy } = of;
  return (
    <View testID="yesterday" style={{ gap: space.s }}>
      {items.map((l) => <Fit key={l.id} item={{ ...l, person: null, today: false }} onDone={() => void of.done([l])} onOpen={() => void of.done([l])} />)}
      <View style={{ flexDirection: 'row', gap: space.s }}>
        {items.length > 1 ? <Button small kind="soft" icon="check" label="All done" disabled={busy} onPress={() => void of.done(items)} /> : null}
        <Button small kind="plain" label={items.length > 1 ? 'Leave them' : 'Leave it'} name="Leave what is open from yesterday" disabled={busy} onPress={() => of.leave(items)} />
      </View>
    </View>
  );
}

export function LeftSheet({ of, onClose }: { of: ReturnType<typeof useLeft>; onClose: () => void }) {
  return (
    <Sheet title="Yesterday" onClose={onClose}>
      <T>{of.items.length ? 'Tap what you did. The rest can go.' : 'That’s yesterday done.'}</T>
      {of.items.length ? <LeftList of={of} /> : <Button label="Good" onPress={onClose} />}
    </Sheet>
  );
}
