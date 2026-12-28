import { useState } from 'react';
import { View } from 'react-native';
import { UrgencyDot, urgencyWords } from '@/components/badge';
import { Item } from '@/components/board';
import { Chips, DateField, Field, Sheet } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { saveMark } from '@/features/day/api';
import { StartButton } from '@/features/busy/provider';
import { UrgencyPicker } from '@/features/home/finish';
import { byUrgency } from '@/features/home/limits';
import { DueChip, dueText, MoveSheet } from '@/features/home/move';
import { SeriousRow } from '@/features/home/parts';
import { TaskReminder, useOwn } from '@/features/reminders/fields';
import { mark, useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { success } from '@/lib/haptics';
import type { Business, BusinessTask } from '@/lib/types';
import { deleteBusinessTask, saveBusinessTask, setBusinessTaskDone, showBusinessTaskDone, type TodoDraft } from './api';
import { lengthOf, lengths, todoForecast, todoUrgency, withLength, type Length } from './limits';
import { Logo } from './logo';
import { LookSheet } from './look-sheet';
import { useOwnerOf } from './whose';

export const newTodo = (business_id: string, title = ''): TodoDraft => ({ business_id, title, description: '', due_on: null, limit_from: null, start_urgency: 'green' });

export const tickTodo = (id: string, done: boolean) => mark(() => setBusinessTaskDone(id, done), () => showBusinessTaskDone(id, done));

/** What is left to do, most urgent first. A paused idea can wait. */
export const openTodos = (list: Business[]) => list.filter((b) => b.stage !== 'paused')
  .flatMap((b) => b.business_tasks.filter((t) => !t.completed_at).map((t) => ({ ...t, business: b, due: t.due_on, urgency: todoUrgency(t) }))).sort(byUrgency);

export function TodoLine({ todo, business, onPress }: { todo: BusinessTask; /** Said when there are more of them. */ business?: Business; onPress: () => void }) {
  const locked = useOwnerOf()(todo.business_id);
  return (
    <Item lit={!locked && todoUrgency(todo) === 'red'} title={todo.title} detail={[business?.name, todo.event && `For ${todo.event.title}`, locked && todo.due_on ? dueText(todo.due_on) : null].filter(Boolean).join(', ') || undefined} onPress={onPress} below={locked ? null : <DueChip tight item={{ ...todo, kind: 'todo' }} />}
      start={business?.logo_path ? <Logo business={business} size={22} /> : undefined}
      check={`Complete ${todo.title}`} onCheck={locked ? undefined : () => tickTodo(todo.id, true)} end={<View style={{ height: 20, justifyContent: 'center' }}><UrgencyDot value={todoUrgency(todo)} /></View>} />
  );
}

const options: { value: Length; label: string }[] = [...lengths, { value: 'date', label: 'A date' }, { value: null, label: 'No limit' }];

export function TodoSheet({ initial, at, onClose }: { initial: TodoDraft; /** The time it has on its day, for a new one. */ at?: string; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [todo, setTodo] = useState(initial);
  const [length, setLength] = useState(lengthOf(initial));
  const { id, title, description, due_on, start_urgency } = todo;
  const choose = (next: Length) => {
    setLength(next);
    // A date starts empty, so nobody saves one they didn't choose.
    setTodo({ ...todo, ...(typeof next === 'number' ? withLength(next) : { due_on: null, limit_from: null }) });
  };
  const reminder = useOwn(id);
  const [moving, setMoving] = useState(false);
  const owner = useOwnerOf()(todo.business_id);
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) { success(); onClose(); } };
  if (owner) return <LookSheet title={title} owner={owner} onClose={onClose} lines={[['When', due_on && dueText(due_on)], ['How urgent', urgencyWords[todoUrgency(todo)]], ['For', initial.id && (initial as BusinessTask).event?.title], ['Notes', description]]} />;
  if (moving && id) return <MoveSheet item={{ kind: 'todo', id, title: initial.title, due_on: initial.due_on }} onClose={onClose} />;
  return (
    <Sheet title={id ? 'Edit to-do' : 'New to-do'} onClose={onClose}>
      {id && todo === initial ? <StartButton item={{ kind: 'todo', item_id: id, title }} onDone={onClose} /> : null}
      {id && todo === initial ? <Button kind="soft" icon="calendar" label="Move to another day" onPress={() => setMoving(true)} /> : null}
      <Field label="What needs doing?" value={title} onChangeText={(v) => setTodo({ ...todo, title: v })} maxLength={200} />
      <Chips label="How long may it take?" options={options} value={length} onChange={choose} />
      {length === 'date' ? <DateField label="Which day?" value={due_on} onChange={(day) => setTodo({ ...todo, due_on: day, limit_from: today() })} /> : null}
      <SeriousRow of={todo} onChange={(serious) => setTodo({ ...todo, serious })} />
      <UrgencyPicker always label="How urgent is it now?" words={urgencyWords} value={start_urgency} onChange={(v) => setTodo({ ...todo, start_urgency: v ?? 'green' })} />
      {length === 'date' && !due_on ? null : <T kind="small">{todoForecast(todo)}</T>}
      <Field label="Notes (optional)" value={description} onChangeText={(v) => setTodo({ ...todo, description: v })} maxLength={4000} multiline style={{ minHeight: 76 }} />
      <TaskReminder own={reminder.own} onChange={reminder.change} />
      <Button label="Save to-do" busy={busy} disabled={!title.trim() || (length === 'date' && !due_on)} onPress={() => void run(async () => {
        const saved = await saveBusinessTask({ ...todo, title: title.trim(), description: description.trim() });
        if (at && !id && due_on) await saveMark(relationshipId, { day: due_on, item_id: saved, at, minutes: null, state: null });
        await reminder.save(saved);
      })} />
      {id ? <Button label="Delete to-do" kind="danger" onPress={() => confirm('Delete this to-do?', 'This can’t be undone.', 'Delete', () => void run(() => deleteBusinessTask(id)))} /> : null}
    </Sheet>
  );
}
