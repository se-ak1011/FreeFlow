import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AccountButton, Avatar } from '@/components/account-button';
import { Board, BoardCard, Few, Hint, Item, QuickAdd } from '@/components/board';
import { Moving, Press } from '@/components/motion';
import { Pie } from '@/components/pie';
import { Card, Screen, T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import {
  completedTasks, eventTime, householdNotes, openTasks, saveItem, saveListWithItem, saveTask, setPurchased, setReminderDone, setTaskDone, shoppingLists, upcomingEvents,
} from '@/features/home/api';
import {
  dueText, EventSheet, newEvent, newTask, NoteSheet, ReminderRow, StepRow, TaskRow, TaskSheet, type EventDraft, type NoteDraft, type TaskDraft,
} from '@/features/home/parts';
import { collectPlans, countPlans, type Plan, type PlanStatus } from '@/features/home/plans';
import { moneyItems } from '@/features/money/api';
import { MoneyGlance } from '@/features/money/glance';
import { quickNotes } from '@/features/notes/api';
import { NotesCard } from '@/features/notes/notes-card';
import { goals } from '@/features/us/api';
import { useAction, useLive } from '@/lib/data';
import { dayLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { colors, radius, space } from '@/theme';

const statuses: { key: PlanStatus; label: string; none: string }[] = [
  { key: 'done', label: 'Done this week', none: 'Nothing finished in the last seven days yet.' },
  { key: 'todo', label: 'To do', none: 'Nothing else to do.' },
  { key: 'today', label: 'Due today', none: 'Nothing due today.' },
  { key: 'overdue', label: 'Overdue', none: 'Nothing overdue.' },
];

function greeting() {
  const hour = new Date().getHours();
  return hour < 5 ? 'Hello' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

export default function HomeDashboard() {
  const { me, partner, relationshipId } = useCouple();
  const { planColors, tones } = useLook();
  const open = useLive(['tasks', 'open'], openTasks);
  const completed = useLive(['tasks', 'completed'], completedTasks);
  const events = useLive(['events', 'upcoming'], upcomingEvents);
  const lists = useLive(['shopping'], shoppingLists);
  const notes = useLive(['notes'], householdNotes);
  const allGoals = useLive(['goals'], goals);
  const money = useLive(['money'], moneyItems);
  const jotted = useLive(['quick-notes'], quickNotes);
  const { act } = useAction();
  const [status, setStatus] = useState<PlanStatus | null>(null);
  const [task, setTask] = useState<TaskDraft | null>(null);
  const [event, setEvent] = useState<EventDraft | null>(null);
  const [note, setNote] = useState<NoteDraft | null>(null);

  const plans = collectPlans([...(open.data ?? []), ...(completed.data ?? [])], notes.data ?? [], allGoals.data ?? []);
  const counts = countPlans(plans);
  const shown = plans.filter((p) => p.status === status);
  const items = (lists.data ?? []).flatMap((list) => list.shopping_items.map((item) => ({ ...item, list: list.name })));
  const toBuy = items.filter((i) => !i.purchased_at);
  const reminders = (notes.data ?? []).filter((n) => n.kind === 'reminder' && !n.done_at);
  const info = (notes.data ?? []).filter((n) => n.kind !== 'reminder');
  const choose = (key: PlanStatus | null) => { tick(); setStatus(key); };
  const lower = (text: string) => text.replace(/^./, (c) => c.toLowerCase());

  return (
    <>
      <Screen root title={`${greeting()}, ${me.display_name}`} audience={partner ? `Our Home, shared with ${partner.display_name}` : 'Shared once your partner joins'}
        action={<AccountButton />} loads={[open, completed, events, lists, notes, allGoals, money, jotted]}>
        <Card style={{ padding: space.m }}>
          {plans.length ? (
            <View style={styles.chart}>
              <Pie selected={status} onSelect={choose}
                slices={statuses.map((s) => ({ key: s.key, value: counts[s.key], color: planColors[s.key].fill, faded: planColors[s.key].faded }))}
                value={`${counts.done}/${plans.length}`} caption="done"
                label={`${counts.done} of ${plans.length} plans done. ${statuses.map((s) => `${s.label}: ${counts[s.key]}`).join(', ')}.`} />
              <View style={styles.legend}>
                <T kind="heading" size={19} style={{ paddingHorizontal: space.s }}>How our plans are going</T>
                {statuses.map((s) => (
                  <Press key={s.key} accessibilityRole="button" accessibilityLabel={`${s.label}: ${counts[s.key]}`} accessibilityState={{ selected: status === s.key }}
                    hitSlop={{ top: 2, bottom: 2 }} onPress={() => choose(status === s.key ? null : s.key)} style={[styles.key, status === s.key && { backgroundColor: planColors[s.key].faded }]}>
                    <View style={[styles.swatch, { backgroundColor: planColors[s.key].fill }]} />
                    <T kind="small" color={colors.ink} style={{ flex: 1 }}>{s.label}</T>
                    <T kind="label">{counts[s.key]}</T>
                  </Press>
                ))}
              </View>
            </View>
          ) : (
            <>
              <T kind="heading">How our plans are going</T>
              <T color={colors.muted}>Add your first task, reminder or goal, and a chart here fills with colour as you get things done.</T>
            </>
          )}
          {plans.length && counts.done === plans.length ? <T kind="label" color={tones.violet.strong}>Everything is done. Enjoy your time together! 🎉</T> : null}
          {status ? (
            <View>
              {shown.length ? shown.map((p) => <Moving key={p.id}><PlanRow plan={p} onTask={setTask} onNote={setNote} /></Moving>)
                : <T kind="small">{statuses.find((s) => s.key === status)!.none}</T>}
            </View>
          ) : null}
        </Card>

        <Board
          left={<>
            <BoardCard title="Tasks" icon="check-square" tone="violet" href="/home/tasks" addLabel="New task" onAdd={() => setTask(newTask)}>
              <Few items={open.data ?? []}>
                {(t) => (
                  <Item key={t.id} title={t.title} detail={t.due_on ? dueText(t.due_on) : undefined} onPress={() => setTask(t)}
                    check={`Complete ${t.title}`} onCheck={() => act(() => setTaskDone(t.id, true))} end={t.assigned_to ? <Avatar id={t.assigned_to} size={22} /> : null} />
                )}
              </Few>
              <QuickAdd label="Add a task" onAdd={(title) => act(() => saveTask(relationshipId, { ...newTask, title }))} />
            </BoardCard>
            <BoardCard title="Reminders" icon="bell" tone="aubergine" href="/home/admin" addLabel="New reminder" onAdd={() => setNote({ kind: 'reminder', title: '', body: '', remind_on: null })}>
              <Few items={reminders} max={3}>
                {(n) => (
                  <Item key={n.id} title={n.title} detail={dueText(n.remind_on!)} onPress={() => setNote(n)}
                    check={`Finish ${n.title}`} onCheck={() => act(() => setReminderDone(n.id, true))} />
                )}
              </Few>
              {reminders.length ? null : <Hint>Bin days, renewals, school forms.</Hint>}
            </BoardCard>
            <MoneyGlance items={money.data ?? []} />
          </>}
          right={<>
            <BoardCard title="Shopping" icon="shopping-cart" tone="lilac" href="/home/shopping">
              <Few items={toBuy} max={5}>
                {(i) => (
                  <Item key={i.id} title={i.quantity ? `${i.name}, ${i.quantity}` : i.name} detail={lists.data!.length > 1 ? i.list : undefined}
                    check={`Bought ${i.name}`} onCheck={() => act(() => setPurchased(i.id, true))} />
                )}
              </Few>
              <QuickAdd label="Add to buy" onAdd={(name) => act(() => (lists.data?.[0]
                ? saveItem(relationshipId, { list_id: lists.data[0].id, name, quantity: '' })
                : saveListWithItem(relationshipId, 'Shopping', name)))} />
            </BoardCard>
            <BoardCard title="Coming up" icon="calendar" tone="periwinkle" href="/home/calendar" addLabel="New event" onAdd={() => setEvent(newEvent(today()))}>
              <Few items={events.data ?? []}>
                {(e) => (
                  <Item key={e.id} title={e.title} detail={`${dayLabel(e.event_date)}, ${lower(eventTime(e))}`} onPress={() => setEvent(e)}
                    end={e.assigned_to ? <Avatar id={e.assigned_to} size={22} /> : null} />
                )}
              </Few>
              {events.data?.length ? null : <Hint>Nothing in the next two weeks.</Hint>}
            </BoardCard>
            <NotesCard notes={jotted.data ?? []} />
            {info.length ? (
              <BoardCard title="Good to know" icon="info" tone="indigo" href="/home/admin" addLabel="New important info" onAdd={() => setNote({ kind: 'info', title: '', body: '', remind_on: null })}>
                <Few items={info} max={3}>{(n) => <Item key={n.id} title={n.title} detail={n.body || undefined} onPress={() => setNote(n)} />}</Few>
              </BoardCard>
            ) : null}
          </>}
        />
      </Screen>
      {task ? <TaskSheet initial={task} onClose={() => setTask(null)} /> : null}
      {event ? <EventSheet initial={event} onClose={() => setEvent(null)} /> : null}
      {note ? <NoteSheet initial={note} onClose={() => setNote(null)} /> : null}
    </>
  );
}

function PlanRow({ plan, onTask, onNote }: { plan: Plan; onTask: (task: TaskDraft) => void; onNote: (note: NoteDraft) => void }) {
  if (plan.kind === 'task') return <TaskRow task={plan.task} onEdit={() => onTask(plan.task)} />;
  if (plan.kind === 'reminder') return <ReminderRow note={plan.note} onEdit={() => onNote(plan.note)} />;
  return <StepRow step={plan.step} goalTitle={plan.goal.title} onOpen={() => router.push({ pathname: '/us/goals/[id]', params: { id: plan.goal.id } }, { withAnchor: true })} />;
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.s },
  legend: { flexGrow: 1, flexBasis: 170 },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 32, paddingHorizontal: space.s, borderRadius: radius.s },
  swatch: { width: 12, height: 12, borderRadius: 6 },
});
