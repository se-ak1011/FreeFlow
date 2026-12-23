import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AccountButton, Avatar } from '@/components/account-button';
import { Moving, Press } from '@/components/motion';
import { Pie } from '@/components/pie';
import { Button, Card, Empty, Icon, List, Screen, Section, T, Tile, Tiles, type IconName } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { completedTasks, eventTime, householdNotes, openTasks, shoppingLists, upcomingEvents } from '@/features/home/api';
import {
  EventSheet, newEvent, newTask, NoteSheet, ReminderRow, StepRow, TaskRow, TaskSheet, type EventDraft, type NoteDraft, type TaskDraft,
} from '@/features/home/parts';
import { collectPlans, countPlans, type Plan, type PlanStatus } from '@/features/home/plans';
import { goals } from '@/features/us/api';
import { useLive } from '@/lib/data';
import { addDays, dayLabel, fromDay, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import type { HouseEvent } from '@/lib/types';
import { colors, fonts, planColors, radius, space, tones, type Tone } from '@/theme';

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
  const { me, partner } = useCouple();
  const open = useLive(['tasks', 'open'], openTasks);
  const completed = useLive(['tasks', 'completed'], completedTasks);
  const events = useLive(['events', 'upcoming'], upcomingEvents);
  const lists = useLive(['shopping'], shoppingLists);
  const notes = useLive(['notes'], householdNotes);
  const allGoals = useLive(['goals'], goals);
  const [status, setStatus] = useState<PlanStatus | null>(null);
  const [task, setTask] = useState<TaskDraft | null>(null);
  const [event, setEvent] = useState<EventDraft | null>(null);
  const [note, setNote] = useState<NoteDraft | null>(null);

  const plans = collectPlans([...(open.data ?? []), ...(completed.data ?? [])], notes.data ?? [], allGoals.data ?? []);
  const counts = countPlans(plans);
  const left = plans.length - counts.done;
  const shown = status ? plans.filter((p) => p.status === status) : plans.filter((p) => p.status !== 'done').slice(0, 5);
  const chosen = statuses.find((s) => s.key === status);
  const toBuy = (lists.data ?? []).flatMap((list) => list.shopping_items.filter((i) => !i.purchased_at));
  const upcoming = events.data ?? [];
  const eventsThisWeek = upcoming.filter((e) => e.event_date < addDays(today(), 7)).length;
  const choose = (key: PlanStatus | null) => { tick(); setStatus(key); };

  return (
    <>
      <Screen root title={`${greeting()}, ${me.display_name}`} audience={partner ? `Our Home, shared with ${partner.display_name}` : 'Shared once your partner joins'}
        action={<AccountButton />} loads={[open, completed, events, lists, notes, allGoals]}>
        <Card>
          <T kind="heading">How our plans are going</T>
          {plans.length ? (
            <View style={styles.chart}>
              <Pie selected={status} onSelect={choose}
                slices={statuses.map((s) => ({ key: s.key, value: counts[s.key], color: planColors[s.key].fill, faded: planColors[s.key].faded }))}
                value={`${counts.done}/${plans.length}`} caption="done"
                label={`${counts.done} of ${plans.length} plans done. ${statuses.map((s) => `${s.label}: ${counts[s.key]}`).join(', ')}.`} />
              <View style={styles.legend}>
                {statuses.map((s) => (
                  <Press key={s.key} accessibilityRole="button" accessibilityLabel={`${s.label}: ${counts[s.key]}`} accessibilityState={{ selected: status === s.key }}
                    onPress={() => choose(status === s.key ? null : s.key)} style={[styles.key, status === s.key && { backgroundColor: planColors[s.key].faded }]}>
                    <View style={[styles.swatch, { backgroundColor: planColors[s.key].fill }]} />
                    <T kind="small" color={colors.ink} style={{ flex: 1 }}>{s.label}</T>
                    <T kind="label">{counts[s.key]}</T>
                  </Press>
                ))}
              </View>
            </View>
          ) : (
            <Empty text="Add your first task, reminder or goal, and this fills with colour as you get things done."
              action={<Button label="Add a task" icon="plus" onPress={() => setTask(newTask)} />} />
          )}
          {plans.length && !left ? <T kind="label" color={tones.violet.strong}>Everything is done. Enjoy your time together! 🎉</T> : null}
        </Card>

        <View style={styles.quick}>
          <QuickAdd icon="check" tone="violet" text="Task" label="New task" onPress={() => setTask(newTask)} />
          <QuickAdd icon="calendar" tone="periwinkle" text="Event" label="New event" onPress={() => setEvent(newEvent(today()))} />
          <QuickAdd icon="bell" tone="aubergine" text="Reminder" label="New reminder" onPress={() => setNote({ kind: 'reminder', title: '', body: '', remind_on: null })} />
        </View>

        {plans.length ? (
          <Section title={chosen?.label ?? 'Next up'}
            action={status ? <Button label="Show all" kind="plain" onPress={() => choose(null)} /> : null}>
            {shown.length ? (
              <List>{shown.map((p) => <Moving key={p.id}><PlanRow plan={p} onTask={setTask} onNote={setNote} /></Moving>)}</List>
            ) : <Empty text={chosen?.none ?? 'Nothing left to do.'} />}
          </Section>
        ) : null}

        <Section title="Coming up">
          {upcoming.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.l }} contentContainerStyle={styles.events}>
              {upcoming.slice(0, 8).map((e) => <EventCard key={e.id} event={e} onPress={() => setEvent(e)} />)}
            </ScrollView>
          ) : <Empty text="Nothing planned for the next two weeks." />}
        </Section>

        <Tiles>
          <Tile icon="check-square" tone="violet" title="Tasks" detail={open.data?.length ? `${open.data.length} open` : 'All clear'} href="/home/tasks" />
          <Tile icon="shopping-cart" tone="lilac" title="Shopping" detail={toBuy.length ? `${toBuy.length} to buy: ${toBuy.map((i) => i.name).join(', ')}` : 'Nothing left to buy'} href="/home/shopping" />
          <Tile icon="calendar" tone="periwinkle" title="Calendar" detail={eventsThisWeek ? `${eventsThisWeek} this week` : 'A quiet week'} href="/home/calendar" />
          <Tile icon="folder" tone="indigo" title="Family admin" detail="Notes and important info" href="/home/admin" />
          <Tile icon="edit-3" tone="plum" title="Quick notes" detail="Write one from anywhere with the + button" href="/notes" />
        </Tiles>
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

function QuickAdd({ icon, tone, text, label, onPress }: { icon: IconName; tone: Tone; text: string; label: string; onPress: () => void }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.add, { backgroundColor: tones[tone].strong }]}>
      <Icon name={icon} size={18} color="#FFFFFF" />
      <T kind="label" color="#FFFFFF">{text}</T>
    </Press>
  );
}

function EventCard({ event, onPress }: { event: HouseEvent; onPress: () => void }) {
  const day = fromDay(event.event_date);
  const tone = event.event_date === today() ? tones.lilac : tones.periwinkle;
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${event.title}, ${dayLabel(event.event_date)}, ${eventTime(event)}`} onPress={onPress} style={styles.event}>
      <View style={styles.eventTop}>
        <View style={[styles.date, { backgroundColor: tone.soft }]}>
          <T kind="small" color={tone.strong} style={{ fontFamily: fonts.strong, lineHeight: 16 }}>{day.toLocaleDateString('en-GB', { weekday: 'short' })}</T>
          <T color={tone.strong} style={{ fontFamily: fonts.heading, fontSize: 22, lineHeight: 26 }}>{day.getDate()}</T>
        </View>
        {event.assigned_to ? <Avatar id={event.assigned_to} /> : null}
      </View>
      <View>
        <T kind="label" numberOfLines={2}>{event.title}</T>
        <T kind="small">{event.event_date === today() ? `Today, ${eventTime(event)}` : eventTime(event)}</T>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.m },
  legend: { flexGrow: 1, flexBasis: 150 },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44, paddingHorizontal: space.s, borderRadius: radius.s },
  swatch: { width: 12, height: 12, borderRadius: 6 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  add: { flexGrow: 1, minHeight: 50, paddingHorizontal: space.m, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  events: { paddingHorizontal: space.l, gap: space.m },
  event: { width: 156, minHeight: 140, borderRadius: radius.m, backgroundColor: colors.surface, padding: space.m, gap: space.m, justifyContent: 'space-between' },
  eventTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  date: { minWidth: 52, paddingVertical: 6, borderRadius: radius.s, alignItems: 'center' },
});
