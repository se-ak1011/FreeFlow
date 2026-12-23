import { useState } from 'react';
import { Avatar } from '@/components/account-button';
import { BoardCard, Few, Hint, Item, QuickAdd } from '@/components/board';
import { useCouple } from '@/features/account/session';
import { eventTime, saveItem, saveListWithItem, saveTask, setPurchased, setReminderDone, setTaskDone } from '@/features/home/api';
import {
  dueText, EventSheet, newEvent, newTask, NoteSheet, TaskSheet, type EventDraft, type NoteDraft, type TaskDraft,
} from '@/features/home/parts';
import { useAction } from '@/lib/data';
import { dayLabel, today } from '@/lib/dates';
import { useEvents, useHouseholdNotes, useLists, useOpenTasks } from './data';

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
