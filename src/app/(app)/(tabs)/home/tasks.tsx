import { useState } from 'react';
import { Chips } from '@/components/forms';
import { Button, Empty, List, Screen, Section } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { completedTasks, openTasks } from '@/features/home/api';
import { newTask, TaskRow, TaskSheet, type TaskDraft } from '@/features/home/parts';
import { useLive } from '@/lib/data';

export default function Tasks() {
  const { people } = useCouple();
  const open = useLive(['tasks', 'open'], openTasks);
  const completed = useLive(['tasks', 'completed'], completedTasks);
  const [who, setWho] = useState<string | null>('all');
  const [editing, setEditing] = useState<TaskDraft | null>(null);
  const shown = (assigned: string | null) => who === 'all' || assigned === who;
  const openShown = (open.data ?? []).filter((t) => shown(t.assigned_to));
  const doneShown = (completed.data ?? []).filter((t) => shown(t.assigned_to));

  return (
    <>
      <Screen title="Tasks and responsibilities" audience="both" loads={[open, completed]}>
        <Chips options={[{ value: 'all' as string | null, label: 'Everything' }, ...people.slice(1), people[0]]} value={who} onChange={setWho} />
        <Button label="Add a task" icon="plus" onPress={() => setEditing({ ...newTask, assigned_to: who === 'all' ? null : who })} />
        <Section title="To do">
          {openShown.length ? (
            <List>{openShown.map((t) => <TaskRow key={t.id} task={t} onEdit={() => setEditing(t)} />)}</List>
          ) : <Empty text="Nothing open here." />}
        </Section>
        {doneShown.length ? (
          <Section title="Done">
            <List>{doneShown.map((t) => <TaskRow key={t.id} task={t} />)}</List>
          </Section>
        ) : null}
      </Screen>
      {editing ? <TaskSheet initial={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
