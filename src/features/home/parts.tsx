import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { Chips, DateField, Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Checkbox, Icon, Row, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useMarkSeen } from '@/features/news/api';
import { useAction } from '@/lib/data';
import { dayLabel, stampLabel, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { NewDot, UrgencyDot, UrgencyTag, urgencyWords } from '@/components/badge';
import { NoteField, VoicePlayer } from '@/components/voice';
import type { HouseholdNote, Task } from '@/lib/types';
import { deleteNote, deleteTask, reopenTask, saveNote, saveOutcome, saveTask, setReminderDone, type Draft, type TaskDraft } from './api';
import { OutcomeSheet, UrgencyPicker, useFinishTask } from './finish';
import { forecast, limitOf, timed, urgencyNow, withLimit, type Limit } from './limits';

export function dueText(day: string) {
  return day < today() ? `Overdue, ${dayLabel(day)}` : `Due ${dayLabel(day).replace(/^(Today|Tomorrow)$/, (w) => w.toLowerCase())}`;
}

/** Who has taken something on, next to its checkbox. */
const Assigned = ({ to, children }: { to: string | null; children: ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{to ? <Avatar id={to} /> : null}{children}</View>
);

export function TaskRow({ task, onEdit }: { task: Task; onEdit?: () => void }) {
  const colors = useColors();
  const { nameOf } = useCouple();
  const finish = useFinishTask();
  return (
    <Row title={task.title} onPress={onEdit}
      detail={[nameOf(task.assigned_to), task.due_on ? dueText(task.due_on).replace(/^./, (c) => c.toLowerCase()) : null].filter(Boolean).join(', ')}
      right={<Assigned to={task.assigned_to}><UrgencyDot value={urgencyNow(timed(task))} />{task.voice_path ? <Icon name="mic" size={14} color={colors.muted} /> : null}<Checkbox asks checked={false} label={`Complete ${task.title}`} onPress={() => finish(task)} /></Assigned>} />
  );
}

/** A finished task: who did it, and what they said about it. */
export function PastTask({ task, onOpen, isNew }: { task: Task; onOpen: () => void; isNew?: boolean }) {
  const colors = useColors();
  const { me, partner } = useCouple();
  const who = task.completed_by === me.id ? 'You' : !task.completed_by ? (partner && task.outcome_at ? 'Both of you' : 'Done') : partner?.id === task.completed_by ? partner.display_name : 'Former partner';
  return (
    <Row title={task.title} onPress={onOpen} detail={`${who}, ${stampLabel(task.completed_at!)}`} right={task.urgency ? <UrgencyTag value={task.urgency} /> : isNew ? <NewDot /> : undefined}
      below={task.outcome || task.outcome_voice_path ? (
        <View style={{ gap: 6, marginTop: 4 }}>
          {task.outcome ? <T kind="small" color={colors.ink}>{task.outcome}</T> : null}
          {task.outcome_voice_path ? <VoicePlayer path={task.outcome_voice_path} /> : null}
        </View>
      ) : null} />
  );
}

/** What came of a task, to read or listen to. */
export function PastTaskSheet({ task, onClose }: { task: Task; onClose: () => void }) {
  const colors = useColors();
  const { nameOf, partner } = useCouple();
  const { act, busy } = useAction();
  const { submit, askDelete } = useSheet(onClose);
  const seen = useMarkSeen();
  const [editing, setEditing] = useState(false);
  if (editing) {
    return <OutcomeSheet title={task.title} start={task} button="Save" busy={busy} onClose={onClose} onSave={async ({ completed_by, outcome, urgency, outcome_voice_path }) => {
      if (await act(async () => { await saveOutcome(task.id, { completed_by, outcome, urgency, outcome_voice_path }); await seen([task.id]); })) onClose();
    }} />;
  }
  return (
    <Sheet title={task.title} onClose={onClose}>
      <T kind="small">{task.completed_by ? `Done by ${nameOf(task.completed_by).replace('You', 'you')}` : partner && task.outcome_at ? 'Done by both of you' : 'Done'}, {stampLabel(task.completed_at!)}</T>
      {task.urgency ? <View style={{ alignSelf: 'flex-start' }}><UrgencyTag value={task.urgency} /></View> : null}
      {task.outcome ? <T>{task.outcome}</T> : null}
      {task.outcome_voice_path ? <VoicePlayer path={task.outcome_voice_path} /> : null}
      {task.outcome || task.outcome_voice_path ? null : <T color={colors.muted}>No notes about how it went.</T>}
      {task.description || task.voice_path ? (
        <View style={{ gap: 6 }}>
          <T kind="label">Notes from before</T>
          {task.description ? <T kind="small" color={colors.ink}>{task.description}</T> : null}
          {task.voice_path ? <VoicePlayer path={task.voice_path} /> : null}
        </View>
      ) : null}
      <Button kind="soft" icon="edit-2" label="Change or add to it" onPress={() => setEditing(true)} />
      <Button kind="plain" icon="rotate-ccw" label="Not done after all" busy={busy} onPress={() => submit(() => reopenTask(task.id))} />
      <Button kind="danger" label="Delete task" onPress={() => askDelete('task', () => deleteTask(task.id))} />
    </Sheet>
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

/** What every sheet of the household does: save and close, or ask before deleting. */
export function useSheet(onClose: () => void) {
  const { act, busy } = useAction();
  return {
    busy,
    submit: async (change: () => Promise<unknown>) => { if (await act(change)) onClose(); },
    askDelete: (what: string, change: () => Promise<unknown>) =>
      confirm(`Delete this ${what}?`, 'It will be removed for both of you.', 'Delete', async () => { if (await act(change)) onClose(); }),
  };
}

export type { TaskDraft };
/** A week, until you say otherwise. */
export const newTask = (): TaskDraft => ({ title: '', description: '', assigned_to: null, voice_path: null, start_urgency: 'green', ...withLimit(7) });
const limits: { value: Limit; label: string }[] = [{ value: 3, label: '3 days' }, { value: 7, label: '7 days' }, { value: 'date', label: 'A date' }, { value: null, label: 'No limit' }];

export function TaskSheet({ initial, onClose }: { initial: TaskDraft; onClose: () => void }) {
  const { people, relationshipId } = useCouple();
  const [task, setTask] = useState(initial);
  const { busy, submit, askDelete } = useSheet(onClose);
  const [limit, setLimit] = useState(limitOf(initial));
  const { id, title, description, assigned_to, due_on, limit_from, start_urgency, voice_path } = task;
  const choose = (next: Limit) => {
    setLimit(next);
    if (typeof next === 'number') setTask({ ...task, ...withLimit(next) });
    // A date starts empty, so nobody saves one they didn't choose.
    else setTask({ ...task, due_on: null, limit_from: null });
  };
  return (
    <Sheet title={id ? 'Edit task' : 'New task'} onClose={onClose}>
      <Field label="What needs doing?" value={title} onChangeText={(v) => setTask({ ...task, title: v })} maxLength={200} />
      <Chips label="Who is it for?" options={people} value={assigned_to} onChange={(v) => setTask({ ...task, assigned_to: v })} />
      <NoteField label="Notes (optional)" value={description} onChangeText={(v) => setTask((t) => ({ ...t, description: v }))} maxLength={4000} style={{ minHeight: 76 }}
        voice={voice_path} onVoice={(path) => setTask((t) => ({ ...t, voice_path: path }))} />
      <Chips label="Time limit" options={limits} value={limit} onChange={choose} />
      {limit === 'date' ? <DateField label="Which day?" value={due_on} onChange={(v) => setTask({ ...task, due_on: v, limit_from: today() })} /> : null}
      <UrgencyPicker always label="How urgent is it now?" words={urgencyWords} value={start_urgency} onChange={(v) => setTask({ ...task, start_urgency: v ?? 'green' })} />
      {limit === 'date' && !due_on ? null : <T kind="small">{forecast(task)}</T>}
      <Button label="Save task" busy={busy} disabled={!title.trim() || (limit === 'date' && !due_on)}
        onPress={() => submit(() => saveTask(relationshipId, { id, title: title.trim(), description: description.trim(), assigned_to, due_on, limit_from, start_urgency, voice_path }))} />
      {id ? <Button label="Delete task" kind="danger" onPress={() => askDelete('task', () => deleteTask(id))} /> : null}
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
  const { id, kind, title, body, remind_on, voice_path } = note;
  return (
    <Sheet title={id ? 'Edit' : 'Add to family administration'} onClose={onClose}>
      <Chips label="Type" options={noteKinds} value={kind} onChange={(v) => setNote({ ...note, kind: v })} />
      <Field label="Title" value={title} onChangeText={(v) => setNote({ ...note, title: v })} maxLength={200} />
      {kind === 'reminder' ? <DateField label="When" value={remind_on} onChange={(v) => setNote({ ...note, remind_on: v })} /> : null}
      <NoteField label="Details" value={body} onChangeText={(v) => setNote((n) => ({ ...n, body: v }))} maxLength={10000} voice={voice_path} onVoice={(path) => setNote((n) => ({ ...n, voice_path: path }))}
        hint={kind === 'info' ? 'Policy numbers, contacts, addresses. Don’t store passwords or card details here.' : undefined} />
      <Button label="Save" busy={busy} disabled={!title.trim() || (kind === 'reminder' && !remind_on)}
        onPress={() => submit(() => saveNote(relationshipId, { id, kind, title: title.trim(), body: body.trim(), voice_path, remind_on: kind === 'reminder' ? remind_on : null }))} />
      {id ? <Button label="Delete" kind="danger" onPress={() => askDelete('item', () => deleteNote(id))} /> : null}
    </Sheet>
  );
}
