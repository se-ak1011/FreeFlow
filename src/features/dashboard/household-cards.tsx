import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { UrgencyDot } from '@/components/badge';
import { BoardCard, Few, Hint, Item, QuickAdd } from '@/components/board';
import { useColors } from '@/components/look';
import { Icon } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { saveItem, saveListWithItem, setPurchased, setReminderDone } from '@/features/home/api';
import { byUrgency, timed, urgencyNow } from '@/features/home/limits';
import { dueText, newTask, NoteSheet, TaskSheet, type NoteDraft, type TaskDraft } from '@/features/home/parts';
import { useFinishTask } from '@/features/home/finish';
import { useAction } from '@/lib/data';
import { useHouseholdNotes, useLists, useOpenTasks } from './data';

/** Tasks and open reminders in one list, most urgent first. `own`: leaves out what your partner does. */
export function TasksCard({ own }: { own?: boolean }) {
  const colors = useColors();
  const { me } = useCouple();
  const finish = useFinishTask();
  const all = useOpenTasks().data ?? [];
  const reminders = (useHouseholdNotes().data ?? []).filter((n) => n.kind === 'reminder' && !n.done_at);
  const { act } = useAction();
  const [task, setTask] = useState<TaskDraft | null>(null);
  const [note, setNote] = useState<NoteDraft | null>(null);
  const lines = [
    ...all.filter((t) => !own || !t.assigned_to || t.assigned_to === me.id).map((t) => ({ due: t.due_on, urgency: urgencyNow(timed(t)), line: (
      <Item key={t.id} title={t.title} detail={t.due_on ? dueText(t.due_on) : undefined} onPress={() => setTask(t)}
        check={`Complete ${t.title}`} asks onCheck={() => finish(t)} end={<><View style={{ height: 20, justifyContent: 'center' }}><UrgencyDot value={urgencyNow(timed(t))} /></View>{t.assigned_to && !own ? <Avatar id={t.assigned_to} size={22} /> : null}</>} />
    ) })),
    ...reminders.map((n) => ({ due: n.remind_on, urgency: urgencyNow({ due_on: n.remind_on, limit_from: null, start_urgency: 'green' }), line: (
      <Item key={n.id} title={n.title} detail={dueText(n.remind_on!)} onPress={() => setNote(n)}
        check={`Finish ${n.title}`} onCheck={() => act(() => setReminderDone(n.id, true))} end={<Icon name="bell" size={13} color={colors.muted} />} />
    ) })),
  ].sort(byUrgency);
  return (
    <BoardCard title="Tasks" icon="check-square" tone="violet" href="/household/tasks" addLabel="New task" onAdd={() => setTask(newTask())}>
      <Few items={lines}>{(l) => l.line}</Few>
      {/* The sheet asks who it is for, and has room for notes. */}
      <QuickAdd label="Add a task" onAdd={async (title) => { setTask({ ...newTask(), title }); return true; }} />
      {task ? <TaskSheet initial={task} onClose={() => setTask(null)} /> : null}
      {note ? <NoteSheet initial={note} onClose={() => setNote(null)} /> : null}
    </BoardCard>
  );
}

export function InfoCard() {
  const info = (useHouseholdNotes().data ?? []).filter((n) => n.kind !== 'reminder');
  const [note, setNote] = useState<NoteDraft | null>(null);
  return (
    <BoardCard title="Good to know" icon="info" tone="indigo" href="/household/admin" addLabel="New important info" onAdd={() => setNote({ kind: 'info', title: '', body: '', remind_on: null, voice_path: null })}>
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
