import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { Chips, DateField, Field, Sheet, TimeField } from '@/components/forms';
import { Button, Checkbox, Row, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { dayLabel, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import type { Commitment, HouseEvent, HouseholdNote, Task } from '@/lib/types';
import { setCommitmentDone } from '@/features/us/api';
import { colors } from '@/theme';
import {
  deleteEvent, deleteNote, deleteTask, eventTime, saveEvent, saveNote, saveTask, setReminderDone, setTaskDone, type Draft,
} from './api';

export function dueText(day: string) {
  return day < today() ? `Overdue, ${dayLabel(day)}` : `Due ${dayLabel(day).replace(/^(Today|Tomorrow)$/, (w) => w.toLowerCase())}`;
}

/** Who has taken something on, next to its checkbox. */
const Assigned = ({ to, children }: { to: string | null; children: ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{to ? <Avatar id={to} /> : null}{children}</View>
);

export function StepRow({ step, goalTitle, onOpen }: { step: Commitment; goalTitle: string; onOpen: () => void }) {
  const { act } = useAction();
  const done = Boolean(step.done_at);
  return (
    <Row title={step.body} done={done} detail={`For ${goalTitle}`} onPress={onOpen}
      right={<Assigned to={step.assigned_to}><Checkbox checked={done} label={`${done ? 'Reopen' : 'Complete'} ${step.body}`} onPress={() => act(() => setCommitmentDone(step.id, !done))} /></Assigned>} />
  );
}

export function TaskRow({ task, onEdit }: { task: Task; onEdit?: () => void }) {
  const { nameOf } = useCouple();
  const { act } = useAction();
  const done = Boolean(task.completed_at);
  return (
    <Row title={task.title} done={done} onPress={onEdit}
      detail={[nameOf(task.assigned_to), task.due_on && !done ? dueText(task.due_on).replace(/^./, (c) => c.toLowerCase()) : null].filter(Boolean).join(', ')}
      right={<Assigned to={task.assigned_to}><Checkbox checked={done} label={`${done ? 'Reopen' : 'Complete'} ${task.title}`} onPress={() => act(() => setTaskDone(task.id, !done))} /></Assigned>} />
  );
}

export function EventRow({ event, showDay, onEdit }: { event: HouseEvent; showDay?: boolean; onEdit?: () => void }) {
  const { nameOf } = useCouple();
  return (
    <Row title={event.title} icon="calendar" tone="periwinkle" onPress={onEdit}
      detail={[showDay ? dayLabel(event.event_date) : null, eventTime(event), event.assigned_to ? nameOf(event.assigned_to) : null].filter(Boolean).join(', ')} />
  );
}

export function ReminderRow({ note, onEdit }: { note: HouseholdNote; onEdit?: () => void }) {
  const { act } = useAction();
  const done = Boolean(note.done_at);
  return (
    <Row title={note.title} done={done} detail={note.remind_on && !done ? dueText(note.remind_on) : note.body || undefined} onPress={onEdit}
      right={<Checkbox checked={done} label={`${done ? 'Reopen' : 'Finish'} ${note.title}`} onPress={() => act(() => setReminderDone(note.id, !done))} />} />
  );
}

function useSheet(onClose: () => void) {
  const { act, busy } = useAction();
  return {
    busy,
    submit: async (change: () => Promise<unknown>) => { if (await act(change)) onClose(); },
    askDelete: (what: string, change: () => Promise<unknown>) =>
      confirm(`Delete this ${what}?`, 'It will be removed for both of you.', 'Delete', async () => { if (await act(change)) onClose(); }),
  };
}

export type TaskDraft = Draft<Omit<Task, 'completed_at'>>;
export const newTask: TaskDraft = { title: '', description: '', assigned_to: null, due_on: null };

export function TaskSheet({ initial, onClose }: { initial: TaskDraft; onClose: () => void }) {
  const { people, relationshipId } = useCouple();
  const [task, setTask] = useState(initial);
  const { busy, submit, askDelete } = useSheet(onClose);
  const { id, title, description, assigned_to, due_on } = task;
  return (
    <Sheet title={id ? 'Edit task' : 'New task'} onClose={onClose}>
      <Field label="What needs doing?" value={title} onChangeText={(v) => setTask({ ...task, title: v })} maxLength={200} />
      <Chips label="Who takes it on?" options={people} value={assigned_to} onChange={(v) => setTask({ ...task, assigned_to: v })} />
      <DateField label="Deadline" optional value={due_on} onChange={(v) => setTask({ ...task, due_on: v })} />
      <Field label="Details" multiline value={description} onChangeText={(v) => setTask({ ...task, description: v })} maxLength={4000} />
      <Button label="Save task" busy={busy} disabled={!title.trim()}
        onPress={() => submit(() => saveTask(relationshipId, { id, title: title.trim(), description: description.trim(), assigned_to, due_on }))} />
      {id ? <Button label="Delete task" kind="danger" onPress={() => askDelete('task', () => deleteTask(id))} /> : null}
    </Sheet>
  );
}

export type EventDraft = Draft<HouseEvent>;
export const newEvent = (day: string): EventDraft =>
  ({ title: '', description: '', event_date: day, start_time: null, end_time: null, assigned_to: null });

export function EventSheet({ initial, onClose }: { initial: EventDraft; onClose: () => void }) {
  const { people, relationshipId } = useCouple();
  const [event, setEvent] = useState({
    ...initial, start_time: initial.start_time?.slice(0, 5) ?? null, end_time: initial.end_time?.slice(0, 5) ?? null,
  });
  const { busy, submit, askDelete } = useSheet(onClose);
  const wrongEnd = Boolean(event.start_time && event.end_time && event.end_time < event.start_time);
  const { id } = event;
  return (
    <Sheet title={id ? 'Edit event' : 'New event'} onClose={onClose}>
      <Field label="What’s happening?" value={event.title} onChangeText={(v) => setEvent({ ...event, title: v })} maxLength={200} />
      <DateField label="Date" value={event.event_date} onChange={(v) => v && setEvent({ ...event, event_date: v })} />
      <TimeField label="Starts" value={event.start_time} onChange={(v) => setEvent({ ...event, start_time: v, end_time: v ? event.end_time : null })} />
      {event.start_time ? <TimeField label="Ends" value={event.end_time} onChange={(v) => setEvent({ ...event, end_time: v })} /> : <T kind="small">Without a start time, this is an all-day event.</T>}
      {wrongEnd ? <T kind="small" color={colors.danger}>The end time is before the start.</T> : null}
      <Chips label="Who is it for?" options={people} value={event.assigned_to} onChange={(v) => setEvent({ ...event, assigned_to: v })} />
      <Field label="Details" multiline value={event.description} onChangeText={(v) => setEvent({ ...event, description: v })} maxLength={4000} />
      <Button label="Save event" busy={busy} disabled={!event.title.trim() || wrongEnd}
        onPress={() => submit(() => saveEvent(relationshipId, { ...event, title: event.title.trim(), description: event.description.trim() }))} />
      {id ? <Button label="Delete event" kind="danger" onPress={() => askDelete('event', () => deleteEvent(id))} /> : null}
    </Sheet>
  );
}

export type NoteDraft = Draft<Omit<HouseholdNote, 'done_at'>>;
const noteKinds = [
  { value: 'note', label: 'Note' }, { value: 'info', label: 'Important info' }, { value: 'reminder', label: 'Reminder' },
] as const;

export function NoteSheet({ initial, onClose }: { initial: NoteDraft; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const [note, setNote] = useState(initial);
  const { busy, submit, askDelete } = useSheet(onClose);
  const { id, kind, title, body, remind_on } = note;
  return (
    <Sheet title={id ? 'Edit' : 'Add to family administration'} onClose={onClose}>
      <Chips label="Type" options={noteKinds} value={kind} onChange={(v) => setNote({ ...note, kind: v })} />
      <Field label="Title" value={title} onChangeText={(v) => setNote({ ...note, title: v })} maxLength={200} />
      {kind === 'reminder' ? <DateField label="When" value={remind_on} onChange={(v) => setNote({ ...note, remind_on: v })} /> : null}
      <Field label="Details" multiline value={body} onChangeText={(v) => setNote({ ...note, body: v })} maxLength={10000}
        hint={kind === 'info' ? 'Policy numbers, contacts, addresses. Don’t store passwords or card details here.' : undefined} />
      <Button label="Save" busy={busy} disabled={!title.trim() || (kind === 'reminder' && !remind_on)}
        onPress={() => submit(() => saveNote(relationshipId, { id, kind, title: title.trim(), body: body.trim(), remind_on: kind === 'reminder' ? remind_on : null }))} />
      {id ? <Button label="Delete" kind="danger" onPress={() => askDelete('item', () => deleteNote(id))} /> : null}
    </Sheet>
  );
}
