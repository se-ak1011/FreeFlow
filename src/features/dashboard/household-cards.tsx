import type { Href } from 'expo-router';
import { use, useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { AddsBelow, BoardCard, Few, Item, QuickAdd } from '@/components/board';
import { useColors } from '@/components/look';
import { Ring } from '@/components/ring';
import { Icon, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { openAdd } from '@/features/add/open';
import { useQuickTodo } from '@/features/add/quick';
import { saveItem, saveListWithItem, setPurchased, setReminderDone, showPurchased } from '@/features/home/api';
import { byUrgency, dueText, urgencyNow } from '@/features/home/limits';
import { DueChip } from '@/features/home/move';
import { UrgencyTap } from '@/features/home/urgency';
import { NoteSheet, TaskSheet, type NoteDraft, type TaskDraft } from '@/features/home/parts';
import { howFar, partOf } from '@/features/home/inside';
import { FridgeGlance } from '@/features/fridge/glance';
import { Kitchen } from '@/features/fridge/small';
import { shopFar, whyOf } from '@/features/home/shop';
import { useFinishTask } from '@/features/home/finish';
import { mark, useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { useHouseholdNotes, useLists, useOpenTasks } from './data';

/** To-dos and open reminders in one list, most urgent first. `own`: leaves out what your partner does. */
export function TasksCard({ own, page = '/household/tasks' }: { own?: boolean; /** Null where something else leads there. */ page?: Href | null }) {
  const colors = useColors();
  const adds = !use(AddsBelow);
  const { me } = useCouple();
  const finish = useFinishTask();
  const quick = useQuickTodo();
  const all = useOpenTasks().data ?? [];
  const reminders = (useHouseholdNotes().data ?? []).filter((n) => n.kind === 'reminder' && !n.done_at);
  const { act } = useAction();
  const [task, setTask] = useState<TaskDraft | null>(null);
  const [note, setNote] = useState<NoteDraft | null>(null);
  const now = today();
  // What your partner took on lights up on their phone.
  const mine = (t: { assigned_to: string | null }) => !t.assigned_to || t.assigned_to === me.id;
  const urgent = all.some((t) => mine(t) && urgencyNow(t) === 'red') || reminders.some((n) => n.remind_on && n.remind_on <= now);
  const lines = [
    ...all.filter((t) => !own || !t.assigned_to || t.assigned_to === me.id).map((t) => ({ due: t.due_on, urgency: urgencyNow(t), line: (
      <Item key={t.id} lit={mine(t) && urgencyNow(t) === 'red'} title={t.title} detail={howFar(t.steps) || undefined} below={<DueChip tight item={{ ...t, kind: 'task' }} />} onPress={() => setTask(t)}
        check={`Complete ${t.title}`} ring={t.steps.length ? <Ring {...partOf(t.steps)} size={26} /> : undefined} asks onCheck={() => finish(t)} end={<><View style={{ height: 20, justifyContent: 'center' }}><UrgencyTap item={{ ...t, kind: 'task' }} value={urgencyNow(t)} /></View>{t.private_to ? <Icon name="lock" size={13} color={colors.muted} /> : t.assigned_to && !own ? <Avatar id={t.assigned_to} size={22} /> : null}</>} />
    ) })),
    ...reminders.map((n) => ({ due: n.remind_on, urgency: urgencyNow({ title: n.title, due_on: n.remind_on, limit_from: null, start_urgency: 'green', serious: true }), line: (
      <Item key={n.id} lit={Boolean(n.remind_on && n.remind_on <= now)} title={n.title} detail={dueText(n.remind_on!)} onPress={() => setNote(n)}
        check={`Finish ${n.title}`} onCheck={() => act(() => setReminderDone(n.id, true))} end={<Icon name="bell" size={13} color={colors.muted} />} />
    ) })),
  ].sort(byUrgency);
  return (
    <BoardCard title="To-do list" icon="check-square" tone="violet" href={page ?? undefined} addsInside urgent={urgent} addLabel="New to-do" onAdd={() => openAdd({ kind: 'todo' })}>
      <Few items={lines} max={adds ? 4 : 40}>{(l) => l.line}</Few>
      {adds ? <QuickAdd label="Add a to-do" onAdd={quick} /> : null}
      {task ? <TaskSheet initial={task} onClose={() => setTask(null)} /> : null}
      {note ? <NoteSheet initial={note} onClose={() => setNote(null)} /> : null}
    </BoardCard>
  );
}

export function ShoppingCard({ page = '/household/shopping' }: { page?: Href | null }) {
  const kitchen = useCouple().settings.style.shop === 'fridge';
  // A small card of its own has room for what matters. Where it is unfolded, everything is there.
  if (kitchen && page) return <BoardCard title="Kitchen" icon="shopping-cart" tone="lilac" href={page}><FridgeGlance /></BoardCard>;
  return <>{kitchen ? <Kitchen /> : null}<ToBuy page={page} /></>;
}

/** What is on all the lists, to tick off and to add to. */
export function ToBuy({ page, title = 'Shopping' }: { page: Href | null; title?: string }) {
  const { relationshipId } = useCouple();
  const lists = useLists().data ?? [];
  const toBuy = lists.flatMap((list) => list.shopping_items.map((item) => ({ ...item, list: list.name }))).filter((i) => !i.purchased_at);
  const { act } = useAction();
  const adds = !use(AddsBelow);
  const far = shopFar(lists.flatMap((l) => l.shopping_items));
  return (
    <BoardCard title={title} icon="shopping-cart" tone="lilac" href={page ?? undefined}>
      {far ? <Far {...far} /> : null}
      <Few items={toBuy} max={adds ? 5 : 40}>
        {(i) => (
          <Item key={i.id} title={i.quantity ? `${i.name}, ${i.quantity}` : i.name} detail={[whyOf(i.why), lists.length > 1 && i.list].filter(Boolean).join(', ') || undefined}
            check={`Bought ${i.name}`} onCheck={() => void mark(() => setPurchased(i.id, true), () => showPurchased(i.id, true))} />
        )}
      </Few>
      {adds ? <QuickAdd label="Add to buy" onAdd={(name) => act(() => (lists[0]
        ? saveItem(relationshipId, { list_id: lists[0].id, name, quantity: '' })
        : saveListWithItem(relationshipId, 'Shopping', name)))} /> : null}
    </BoardCard>
  );
}

/** How far the shopping is. */
export const Far = ({ done, total, size }: { done: number; total: number; size?: number }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <Ring done={done} total={total} size={size} label={`Shopping: ${done} of ${total} bought`} />
    <T kind="small" style={{ flex: 1 }}>{done === total ? 'All bought!' : `${done} of ${total} bought`}</T>
  </View>
);
