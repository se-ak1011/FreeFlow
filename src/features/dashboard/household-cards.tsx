import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { BoardCard, Few, Hint, Item, QuickAdd } from '@/components/board';
import { Chart } from '@/components/chart';
import { Moving } from '@/components/motion';
import { Card, T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { eventTime, saveItem, saveListWithItem, saveTask, setPurchased, setReminderDone, setTaskDone } from '@/features/home/api';
import {
  dueText, EventSheet, newEvent, newTask, NoteSheet, ReminderRow, StepRow, TaskRow, TaskSheet, type EventDraft, type NoteDraft, type TaskDraft,
} from '@/features/home/parts';
import { collectPlans, countPlans, type Plan, type PlanStatus } from '@/features/home/plans';
import { useAction } from '@/lib/data';
import { dayLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import type { ChartStyle } from '@/lib/types';
import { colors, space } from '@/theme';
import { useCompletedTasks, useEvents, useGoals, useHouseholdNotes, useLists, useOpenTasks } from './data';

const statuses: { key: PlanStatus; label: string; none: string }[] = [
  { key: 'done', label: 'Done this week', none: 'Nothing finished in the last seven days yet.' },
  { key: 'todo', label: 'To do', none: 'Nothing else to do.' },
  { key: 'today', label: 'Due today', none: 'Nothing due today.' },
  { key: 'overdue', label: 'Overdue', none: 'Nothing overdue.' },
];

export function PlansChart({ chart }: { chart: ChartStyle }) {
  const { planColors, tones } = useLook();
  const open = useOpenTasks().data ?? [];
  const completed = useCompletedTasks().data ?? [];
  const notes = useHouseholdNotes().data ?? [];
  const goals = useGoals().data ?? [];
  const [status, setStatus] = useState<PlanStatus | null>(null);
  const [task, setTask] = useState<TaskDraft | null>(null);
  const [note, setNote] = useState<NoteDraft | null>(null);
  const plans = collectPlans([...open, ...completed], notes, goals);
  const counts = countPlans(plans);
  const shown = plans.filter((p) => p.status === status);
  return (
    <Card style={{ padding: space.m }}>
      <T kind="heading" size={19}>How our plans are going</T>
      {plans.length ? (
        <Chart style={chart} selected={status} onSelect={(key) => { tick(); setStatus(key); }} value={`${counts.done}/${plans.length}`} caption="done"
          parts={statuses.map((s) => ({ key: s.key, label: s.label, value: counts[s.key], color: planColors[s.key].fill, faded: planColors[s.key].faded }))} />
      ) : <T color={colors.muted}>Add your first task, reminder or goal, and this fills with colour as you get things done.</T>}
      {plans.length && counts.done === plans.length ? <T kind="label" color={tones.violet.strong}>Everything is done. Enjoy your time together! 🎉</T> : null}
      {status ? (
        <View>
          {shown.length ? shown.map((p) => <Moving key={p.id}><PlanRow plan={p} onTask={setTask} onNote={setNote} /></Moving>)
            : <T kind="small">{statuses.find((s) => s.key === status)!.none}</T>}
        </View>
      ) : null}
      {task ? <TaskSheet initial={task} onClose={() => setTask(null)} /> : null}
      {note ? <NoteSheet initial={note} onClose={() => setNote(null)} /> : null}
    </Card>
  );
}

function PlanRow({ plan, onTask, onNote }: { plan: Plan; onTask: (task: TaskDraft) => void; onNote: (note: NoteDraft) => void }) {
  if (plan.kind === 'task') return <TaskRow task={plan.task} onEdit={() => onTask(plan.task)} />;
  if (plan.kind === 'reminder') return <ReminderRow note={plan.note} onEdit={() => onNote(plan.note)} />;
  return <StepRow step={plan.step} goalTitle={plan.goal.title} onOpen={() => router.push({ pathname: '/us/goals/[id]', params: { id: plan.goal.id } }, { withAnchor: true })} />;
}

/** `own`: leaves out what your partner does, and gives you what you add. */
export function TasksCard({ own }: { own?: boolean }) {
  const { me, relationshipId } = useCouple();
  const all = useOpenTasks().data ?? [];
  const tasks = own ? all.filter((t) => !t.assigned_to || t.assigned_to === me.id) : all;
  const { act } = useAction();
  const [task, setTask] = useState<TaskDraft | null>(null);
  const blank = own ? { ...newTask, assigned_to: me.id } : newTask;
  return (
    <BoardCard title={own ? 'My tasks' : 'Tasks'} icon="check-square" tone="violet" href="/household/tasks" addLabel="New task" onAdd={() => setTask(blank)}>
      <Few items={tasks}>
        {(t) => (
          <Item key={t.id} title={t.title} detail={t.due_on ? dueText(t.due_on) : undefined} onPress={() => setTask(t)}
            check={`Complete ${t.title}`} onCheck={() => act(() => setTaskDone(t.id, true))} end={t.assigned_to && !own ? <Avatar id={t.assigned_to} size={22} /> : null} />
        )}
      </Few>
      <QuickAdd label={own ? 'Add my task' : 'Add a task'} onAdd={(title) => act(() => saveTask(relationshipId, { ...blank, title }))} />
      {task ? <TaskSheet initial={task} onClose={() => setTask(null)} /> : null}
    </BoardCard>
  );
}

export function RemindersCard() {
  const reminders = (useHouseholdNotes().data ?? []).filter((n) => n.kind === 'reminder' && !n.done_at);
  const { act } = useAction();
  const [note, setNote] = useState<NoteDraft | null>(null);
  return (
    <BoardCard title="Reminders" icon="bell" tone="aubergine" href="/household/admin" addLabel="New reminder" onAdd={() => setNote({ kind: 'reminder', title: '', body: '', remind_on: null })}>
      <Few items={reminders} max={3}>
        {(n) => (
          <Item key={n.id} title={n.title} detail={dueText(n.remind_on!)} onPress={() => setNote(n)}
            check={`Finish ${n.title}`} onCheck={() => act(() => setReminderDone(n.id, true))} />
        )}
      </Few>
      {reminders.length ? null : <Hint>Bin days, renewals, school forms.</Hint>}
      {note ? <NoteSheet initial={note} onClose={() => setNote(null)} /> : null}
    </BoardCard>
  );
}

export function InfoCard() {
  const info = (useHouseholdNotes().data ?? []).filter((n) => n.kind !== 'reminder');
  const [note, setNote] = useState<NoteDraft | null>(null);
  return (
    <BoardCard title="Good to know" icon="info" tone="indigo" href="/household/admin" addLabel="New important info" onAdd={() => setNote({ kind: 'info', title: '', body: '', remind_on: null })}>
      <Few items={info} max={3}>{(n) => <Item key={n.id} title={n.title} detail={n.body || undefined} onPress={() => setNote(n)} />}</Few>
      {info.length ? null : <Hint>Wi-Fi code, meter numbers, the plumber.</Hint>}
      {note ? <NoteSheet initial={note} onClose={() => setNote(null)} /> : null}
    </BoardCard>
  );
}

export function ShoppingCard() {
  const { relationshipId } = useCouple();
  const lists = useLists().data ?? [];
  const toBuy = lists.flatMap((list) => list.shopping_items.map((item) => ({ ...item, list: list.name }))).filter((i) => !i.purchased_at);
  const { act } = useAction();
  return (
    <BoardCard title="Shopping" icon="shopping-cart" tone="lilac" href="/household/shopping">
      <Few items={toBuy} max={5}>
        {(i) => (
          <Item key={i.id} title={i.quantity ? `${i.name}, ${i.quantity}` : i.name} detail={lists.length > 1 ? i.list : undefined}
            check={`Bought ${i.name}`} onCheck={() => act(() => setPurchased(i.id, true))} />
        )}
      </Few>
      <QuickAdd label="Add to buy" onAdd={(name) => act(() => (lists[0]
        ? saveItem(relationshipId, { list_id: lists[0].id, name, quantity: '' })
        : saveListWithItem(relationshipId, 'Shopping', name)))} />
    </BoardCard>
  );
}

export function EventsCard() {
  const events = useEvents().data ?? [];
  const [event, setEvent] = useState<EventDraft | null>(null);
  return (
    <BoardCard title="Coming up" icon="calendar" tone="periwinkle" href="/household/calendar" addLabel="New event" onAdd={() => setEvent(newEvent(today()))}>
      <Few items={events}>
        {(e) => (
          <Item key={e.id} title={e.title} detail={`${dayLabel(e.event_date)}, ${eventTime(e).replace(/^./, (c) => c.toLowerCase())}`} onPress={() => setEvent(e)}
            end={e.assigned_to ? <Avatar id={e.assigned_to} size={22} /> : null} />
        )}
      </Few>
      {events.length ? null : <Hint>Nothing in the next two weeks.</Hint>}
      {event ? <EventSheet initial={event} onClose={() => setEvent(null)} /> : null}
    </BoardCard>
  );
}
