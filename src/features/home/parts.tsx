import { useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { Chips, DateField, Field, Segments, Sheet, SwitchRow } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Checkbox, Icon, Row, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { saveMark } from '@/features/day/api';
import { StartButton } from '@/features/busy/provider';
import { useMarkSeen } from '@/features/news/api';
import { TaskReminder, useOwn } from '@/features/reminders/fields';
import { useAction } from '@/lib/data';
import { stampLabel, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { NewDot, UrgencyDot, UrgencyTag, urgencyWords } from '@/components/badge';
import { Ring } from '@/components/ring';
import { NoteField, VoicePlayer } from '@/components/voice';
import type { HouseholdNote, Task } from '@/lib/types';
import { isSerious } from './serious';
import { deleteNote, deleteTask, reopenTask, saveNote, saveOutcome, saveSteps, saveTask, type Draft, type TaskDraft } from './api';
import { OutcomeFields, UrgencyPicker, useFinishTask } from './finish';
import { howFar, inOrder, partOf, type StepDraft } from './inside';
import { forecast, limitOf, timed, urgencyNow, withLimit, type Limit } from './limits';
import { saveReward, useRewards, type RewardDraft } from './rewards';
import { DueChip, MoveSheet } from './move';
import { StepFields, Steps, StepsRead } from './steps';
import { Surprise, SurpriseFields } from './surprise';

/** Who has taken something on, next to its checkbox. */
const Assigned = ({ to, children }: { to: string | null; children: ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{to ? <Avatar id={to} /> : null}{children}</View>
);

export function TaskRow({ task, onEdit }: { task: Task; onEdit?: () => void }) {
  const colors = useColors();
  const { nameOf, me } = useCouple();
  const finish = useFinishTask();
  const row = (
    <Row title={task.title} onPress={onEdit} lit={(!task.assigned_to || task.assigned_to === me.id) && urgencyNow(timed(task)) === 'red'}
      detail={[nameOf(task.assigned_to), howFar(task.steps), task.event && `for ${task.event.title}`, task.let_go && 'only that day'].filter(Boolean).join(', ')}
      apart={<DueChip item={{ ...task, kind: 'task' }} />}
      right={<Assigned to={task.assigned_to}>{!task.assigned_to || task.assigned_to === me.id ? <StartButton small item={{ kind: 'task', item_id: task.id, title: task.title }} /> : null}<UrgencyDot value={urgencyNow(timed(task))} />{task.voice_path ? <Icon name="mic" size={14} color={colors.muted} /> : null}<Checkbox asks checked={false} ring={task.steps.length ? <Ring {...partOf(task.steps)} /> : undefined} label={`Complete ${task.title}`} onPress={() => finish(task)} /></Assigned>} />
  );
  return task.steps.length ? <View>{row}<Steps task={task} /></View> : row;
}

/** A finished to-do: who did it, and what they said about it. */
export function PastTask({ task, onOpen, isNew }: { task: Task; onOpen: () => void; isNew?: boolean }) {
  const colors = useColors();
  const { me, partner, nameOf, own } = useCouple();
  const who = task.completed_by === me.id ? 'You' : !task.completed_by ? (partner && task.outcome_at && task.relationship_id !== own?.id ? 'Both of you' : 'Done') : partner?.id === task.completed_by ? partner.display_name : nameOf(task.completed_by);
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

/** What came of a to-do, to read or listen to. */
export function PastTaskSheet({ task, onClose }: { task: Task; onClose: () => void }) {
  const colors = useColors();
  const { nameOf, partner, me, own } = useCouple();
  const { act, busy } = useAction();
  const rewards = (useRewards().data ?? []).filter((r) => r.task_id === task.id);
  const [hidden, mine] = [rewards.find((r) => r.made_by === me.id), rewards.find((r) => r.won_by === me.id)];
  const [opening, setOpening] = useState(false);
  const { submit, askDelete } = useSheet(onClose);
  const seen = useMarkSeen();
  const [editing, setEditing] = useState(false);
  if (editing) {
    return <Sheet title={task.title} onClose={onClose}><OutcomeFields alone={Boolean(own) && task.relationship_id === own?.id} start={task} button="Save" busy={busy} onSave={async ({ completed_by, outcome, urgency, outcome_voice_path }) => {
      if (await act(async () => { await saveOutcome(task.id, { completed_by, outcome, urgency, outcome_voice_path }); await seen([task.id]); })) onClose();
    }} /></Sheet>;
  }
  if (opening && mine) return <Sheet title="A surprise for you" onClose={onClose}><Surprise reward={mine} onClose={onClose} /></Sheet>;
  return (
    <Sheet title={task.title} onClose={onClose}>
      <T kind="small">{task.completed_by ? `Done by ${nameOf(task.completed_by).replace('You', 'you')}` : partner && task.outcome_at && task.relationship_id !== own?.id ? 'Done by both of you' : 'Done'}, {stampLabel(task.completed_at!)}</T>
      {task.urgency ? <View style={{ alignSelf: 'flex-start' }}><UrgencyTag value={task.urgency} /></View> : null}
      {task.outcome ? <T>{task.outcome}</T> : null}
      {task.outcome_voice_path ? <VoicePlayer path={task.outcome_voice_path} /> : null}
      {task.outcome || task.outcome_voice_path ? null : <T color={colors.muted}>No notes about how it went.</T>}
      {mine ? <Button icon="gift" label={`Your surprise from ${nameOf(mine.made_by)}`} onPress={() => setOpening(true)} /> : null}
      {hidden ? <T kind="small">{hidden.won_by ? `${nameOf(hidden.won_by)} got the surprise you hid in here.` : 'You hid a surprise in here. It stayed hidden, and it still is.'}</T> : null}
      {task.steps.length ? <StepsRead steps={task.steps} /> : null}
      {task.description || task.voice_path ? (
        <View style={{ gap: 6 }}>
          <T kind="label">Notes from before</T>
          {task.description ? <T kind="small" color={colors.ink}>{task.description}</T> : null}
          {task.voice_path ? <VoicePlayer path={task.voice_path} /> : null}
        </View>
      ) : null}
      <Button kind="soft" icon="edit-2" label="Change or add to it" onPress={() => setEditing(true)} />
      <Button kind="plain" icon="rotate-ccw" label="Not done after all" busy={busy} onPress={() => submit(() => reopenTask(task.id))} />
      <Button kind="danger" label="Delete to-do" onPress={() => askDelete('to-do', () => deleteTask(task.id))} />
    </Sheet>
  );
}

/** Whether something is for the household or only for you. Only housemates choose that, and only when it is new. `shared`: how it starts. */
export function useWhere(row: { id?: string; relationship_id?: string }, shared: boolean) {
  const { kind, own, relationshipId, sharing } = useCouple();
  const mine = kind === 'housemates' ? own : null;
  const [chosen, setBoth] = useState(row.relationship_id ? row.relationship_id !== mine?.id : shared);
  const both = !mine || chosen;
  return {
    both, relationshipId: both ? relationshipId : mine.id,
    field: (onChange?: (both: boolean) => void) => (!mine ? null
      : row.id ? (both ? null : <T kind="small">Only you can see this.</T>)
      : <Chips label="Who sees it?" options={sharing} value={both} onChange={(next) => { setBoth(next); onChange?.(next); }} />),
  };
}

/** What every sheet of the household does: save and close, or ask before deleting. */
export function useSheet(onClose: () => void) {
  const { act, busy } = useAction();
  return {
    busy,
    submit: async (change: () => Promise<unknown>) => { if (await act(change)) onClose(); },
    askDelete: (what: string, change: () => Promise<unknown>) =>
      confirm(`Delete this ${what}?`, 'It will be removed for everyone who can see it.', 'Delete', async () => { if (await act(change)) onClose(); }),
  };
}

export type { TaskDraft };
/** Switches itself on for things that sound like it, until someone says otherwise. */
export const SeriousRow = ({ of, onChange }: { of: Parameters<typeof isSerious>[0]; onChange: (on: boolean) => void }) =>
  <SwitchRow icon="alert-triangle" title="There’s trouble if it’s late" detail="A fine, a cost or a lost place. It then shows on Home, under the day." on={isSerious(of)} onChange={onChange} />;
/** A week, until you say otherwise. */
export const newTask = (): TaskDraft => ({ title: '', description: '', assigned_to: null, voice_path: null, start_urgency: 'green', let_go: false, ...withLimit(7) });
const limits: { value: Limit; label: string }[] = [{ value: 0, label: 'Today' }, { value: 3, label: '3 days' }, { value: 7, label: '7 days' }, { value: 'date', label: 'A date' }, { value: null, label: 'No limit' }];

export function TaskSheet({ initial, at, onClose }: { initial: TaskDraft; /** The time it has on its day, for a new one. */ at?: string; onClose: () => void }) {
  const { people, me, partner, partnerName, couple } = useCouple();
  const where = useWhere(initial, true);
  const { relationshipId } = where;
  const [task, setTask] = useState(initial);
  const before = inOrder(initial.steps ?? []);
  const [steps, setSteps] = useState<StepDraft[]>(before);
  // Someone who doesn't press return still means it.
  const [typed, setTyped] = useState('');
  const { busy, submit, askDelete } = useSheet(onClose);
  const [limit, setLimit] = useState(limitOf(initial));
  const { id, title, description, assigned_to, due_on, limit_from, let_go, serious, start_urgency, voice_path } = task;
  const reminder = useOwn(id);
  const hidden = (useRewards().data ?? []).find((r) => r.task_id === id && r.made_by === me.id) ?? null;
  const [moving, setMoving] = useState(false);
  const [surprise, setSurprise] = useState<RewardDraft | null>(null);
  const draft = surprise ?? (hidden && { words: hidden.words, path: hidden.photo_path, photo: null });
  // If something goes wrong halfway, trying again goes on from there.
  const saved = useRef(new Set<string>());
  const once = async (what: string, change: () => Promise<unknown>) => { if (saved.current.has(what)) return; await change(); saved.current.add(what); };
  const save = () => submit(async () => {
    const to = await saveTask(relationshipId, { id, title: title.trim(), description: description.trim(), assigned_to, due_on, limit_from, let_go: let_go && Boolean(due_on), serious, start_urgency, voice_path });
    if (!id) setTask((t) => ({ ...t, id: to }));
    await once('steps', () => saveSteps(relationshipId, to, before, typed.trim() ? [...steps, { title: typed, done_at: null }] : steps));
    if (surprise) await once('surprise', () => saveReward(relationshipId, to, me.id, hidden, surprise));
    if (at && !initial.id && due_on) await once('time', () => saveMark(relationshipId, { day: due_on, item_id: to, at, minutes: null, state: null }));
    await reminder.save(to);
  });
  const choose = (next: Limit) => {
    setLimit(next);
    if (typeof next === 'number') setTask({ ...task, ...withLimit(next) });
    // A date starts empty, so nobody saves one they didn't choose.
    else setTask({ ...task, due_on: null, limit_from: null });
  };
  if (moving && id) return <MoveSheet item={{ kind: 'task', id, title: initial.title, due_on: initial.due_on }} onClose={onClose} />;
  return (
    <Sheet title={initial.id ? 'Edit to-do' : 'New to-do'} onClose={onClose}>
      {id && task === initial && !typed && (!assigned_to || assigned_to === me.id) ? <StartButton item={{ kind: 'task', item_id: id, title: initial.title }} onDone={onClose} /> : null}
      {id && task === initial && !typed ? <Button kind="soft" icon="calendar" label="Move to another day" onPress={() => setMoving(true)} /> : null}
      <Field label="What needs doing?" value={title} onChangeText={(v) => setTask({ ...task, title: v })} maxLength={200} />
      <StepFields steps={steps} onChange={setSteps} onType={setTyped} />
      {where.field((both) => { if (!both) setTask({ ...task, assigned_to: null }); })}
      {where.both && people.length ? <Chips label="Who is it for?" options={people} value={assigned_to} onChange={(v) => setTask({ ...task, assigned_to: v })} /> : null}
      <NoteField label="Notes (optional)" value={description} onChangeText={(v) => setTask((t) => ({ ...t, description: v }))} maxLength={4000} style={{ minHeight: 76 }}
        voice={voice_path} onVoice={(path) => setTask((t) => ({ ...t, voice_path: path }))} />
      <Chips label="Time limit" options={limits} value={limit} onChange={choose} />
      {limit === 'date' ? <DateField label="Which day?" value={due_on} onChange={(v) => setTask({ ...task, due_on: v, limit_from: today() })} /> : null}
      {due_on ? <Segments label="If it isn’t done by then" options={[{ value: false, label: 'Keep it' }, { value: true, label: 'Let it go' }]} value={let_go} onChange={(v) => setTask({ ...task, let_go: v })} /> : null}
      {due_on && let_go ? null : <SeriousRow of={task} onChange={(v) => setTask({ ...task, serious: v })} />}
      <UrgencyPicker always label="How urgent is it now?" words={urgencyWords} value={start_urgency} onChange={(v) => setTask({ ...task, start_urgency: v ?? 'green' })} />
      {limit === 'date' && !due_on ? null : <T kind="small">{`${forecast(task)}${due_on && let_go ? ' If it’s missed, it goes away by itself.' : ''}`}</T>}
      <TaskReminder own={reminder.own} onChange={reminder.change} />
      {draft ? <SurpriseFields value={draft} onChange={setSurprise} />
        : partner && couple && assigned_to !== me.id ? <Button kind="plain" icon="gift" label={`Hide a surprise for ${partnerName}`} onPress={() => setSurprise({ words: '', path: null, photo: null })} /> : null}
      <Button label="Save to-do" busy={busy} disabled={!title.trim() || (limit === 'date' && !due_on)}
        onPress={() => void save()} />
      {id ? <Button label="Delete to-do" kind="danger" onPress={() => askDelete('to-do', () => deleteTask(id))} /> : null}
    </Sheet>
  );
}

export type NoteDraft = Draft<Omit<HouseholdNote, 'done_at'>>;

/** Reminders are from before tasks had a date. The ones there are can still be changed. */
export function NoteSheet({ initial, onClose }: { initial: NoteDraft; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const [note, setNote] = useState(initial);
  const { busy, submit, askDelete } = useSheet(onClose);
  const { id, title, body, remind_on, voice_path } = note;
  return (
    <Sheet title="Edit reminder" onClose={onClose}>
      <Field label="Title" value={title} onChangeText={(v) => setNote({ ...note, title: v })} maxLength={200} />
      <DateField label="When" value={remind_on} onChange={(v) => setNote({ ...note, remind_on: v })} />
      <NoteField label="Details" value={body} onChangeText={(v) => setNote((n) => ({ ...n, body: v }))} maxLength={10000} voice={voice_path} onVoice={(path) => setNote((n) => ({ ...n, voice_path: path }))} />
      <Button label="Save" busy={busy} disabled={!title.trim() || !remind_on} onPress={() => submit(() => saveNote(relationshipId, { ...note, title: title.trim(), body: body.trim() }))} />
      {id ? <Button label="Delete" kind="danger" onPress={() => askDelete('reminder', () => deleteNote(id))} /> : null}
    </Sheet>
  );
}
