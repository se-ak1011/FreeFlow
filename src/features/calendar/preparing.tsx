import { useState } from 'react';
import { View } from 'react-native';
import { UrgencyDot } from '@/components/badge';
import { Item, QuickAdd } from '@/components/board';
import { Chips } from '@/components/forms';
import { IconButton, T } from '@/components/ui';
import { saveEventTodos } from '@/features/business/api';
import { useBusinessChoice } from '@/features/business/choice';
import { todoUrgency } from '@/features/business/limits';
import { TodoSheet, tickTodo } from '@/features/business/todos';
import { eventTasks, saveEventTasks } from '@/features/home/api';
import { FinishSheet } from '@/features/home/finish';
import { timed, urgencyNow } from '@/features/home/limits';
import { dueText } from '@/features/home/move';
import { TaskSheet } from '@/features/home/parts';
import { useLive } from '@/lib/data';
import type { BusinessTask, HouseEvent, Task } from '@/lib/types';
import { space } from '@/theme';
import { leadsFor, limitBefore, nextTime } from './before';

type Plan = Pick<HouseEvent, 'event_date' | 'repeats' | 'repeats_until'> & { id?: string };
type Opened = { task: Task; finish?: boolean } | { todo: BusinessTask };

/** What has to happen before an event. New ones are made when the event is saved, as tasks at home or to-dos of the business. */
export function usePreparing(event: Plan, work: boolean) {
  const { id } = event;
  const tasks = useLive(['tasks', 'event', id], () => eventTasks(id!), undefined, Boolean(id) && !work).data ?? [];
  const todos = (useBusinessChoice().list).flatMap((b) => b.business_tasks).filter((t) => work && id && t.event_id === id);
  const [fresh, setFresh] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [chosen, setChosen] = useState<number | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const day = nextTime(event);
  const { lead, ...limit } = limitBefore(day, chosen);
  const close = () => setOpened(null);
  const add = (title: string) => setFresh((f) => [...f, title]);
  // What was done for the last birthday says nothing about the next.
  const current = <T extends { completed_at: string | null }>(list: T[]) => (event.repeats === 'once' ? list : list.filter((t) => !t.completed_at));
  const detail = (t: Pick<Task, 'completed_at' | 'due_on'>) => (t.completed_at ? 'Done' : t.due_on ? dueText(t.due_on) : undefined);

  return {
    /** In the place of the event's own sheet: a phone shows one at a time. */
    sheet: !opened ? null : 'todo' in opened ? <TodoSheet initial={opened.todo} onClose={close} />
      : opened.finish ? <FinishSheet task={opened.task} onClose={close} /> : <TaskSheet initial={opened.task} onClose={close} />,
    async save(event_id: string, relationship_id: string, { assigned_to, tag_id }: Pick<HouseEvent, 'assigned_to' | 'tag_id'>) {
      const titles = [...fresh, typed.trim()].filter(Boolean);
      if (!titles.length) return;
      await (work ? saveEventTodos(tag_id!, event_id, titles, limit) : saveEventTasks(relationship_id, event_id, titles, { ...limit, assigned_to }));
      setFresh([]);
      setTyped('');
    },
    fields: (
      <View style={{ gap: space.s }}>
        <T kind="label">To do before it</T>
        {current(tasks).map((t) => (
          <Item key={t.id} title={t.title} detail={detail(t)} done={Boolean(t.completed_at)} asks check={`Complete ${t.title}`} onCheck={t.completed_at ? undefined : () => setOpened({ task: t, finish: true })}
            onPress={t.completed_at ? undefined : () => setOpened({ task: t })} end={t.completed_at ? null : <UrgencyDot value={urgencyNow(timed(t))} />} />
        ))}
        {current(todos).map((t) => (
          <Item key={t.id} title={t.title} detail={detail(t)} done={Boolean(t.completed_at)} check={`Complete ${t.title}`} onCheck={() => tickTodo(t.id, !t.completed_at)}
            onPress={() => setOpened({ todo: t })} end={t.completed_at ? null : <UrgencyDot value={todoUrgency(t)} />} />
        ))}
        {fresh.map((title, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T style={{ flex: 1 }}>{title}</T>
            <IconButton name="x" label={`Leave out ${title}`} onPress={() => setFresh(fresh.filter((_, j) => j !== i))} />
          </View>
        ))}
        <QuickAdd label={fresh.length ? 'Something else' : 'Such as: book a table'} name="Something to do before it" onType={setTyped} onAdd={async (title) => { add(title); return true; }} />
        {fresh.length || typed.trim() ? (
          <>
            {lead === null ? null : <Chips label="Done by" options={leadsFor(day)} value={lead} onChange={setChosen} />}
            <T kind="small">{`${work ? 'They become to-dos of the business' : 'They go on your To-do list'} when you save.`}</T>
          </>
        ) : null}
      </View>
    ),
  };
}
