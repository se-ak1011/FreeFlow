import { useState } from 'react';
import { AccountButton } from '@/components/account-button';
import { Button, Empty, List, Row, Screen, Section } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { householdNotes, openTasks, shoppingLists, upcomingEvents } from '@/features/home/api';
import { EventRow, EventSheet, newTask, ReminderRow, TaskRow, TaskSheet, type EventDraft, type TaskDraft } from '@/features/home/parts';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';

export default function HomeDashboard() {
  const { partner } = useCouple();
  const tasks = useLive(['tasks', 'open'], openTasks);
  const events = useLive(['events', 'upcoming'], upcomingEvents);
  const lists = useLive(['shopping'], shoppingLists);
  const notes = useLive(['notes'], householdNotes);
  const [task, setTask] = useState<TaskDraft | null>(null);
  const [event, setEvent] = useState<EventDraft | null>(null);

  const reminders = (notes.data ?? []).filter((n) => n.kind === 'reminder' && !n.done_at && n.remind_on! <= addDays(today(), 7));
  const toBuy = (lists.data ?? [])
    .map((list) => ({ list, open: list.shopping_items.filter((i) => !i.purchased_at) }))
    .filter(({ open }) => open.length);
  const openCount = tasks.data?.length ?? 0;

  return (
    <>
      <Screen root title="Our Home" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'}
        action={<AccountButton />} loads={[tasks, events, lists, notes]}>
        {reminders.length ? (
          <Section title="Reminders">
            <List>{reminders.map((n) => <ReminderRow key={n.id} note={n} />)}</List>
          </Section>
        ) : null}

        <Section title="Coming up">
          {events.data?.length ? (
            <List>{events.data.slice(0, 4).map((e) => <EventRow key={e.id} event={e} showDay onEdit={() => setEvent(e)} />)}</List>
          ) : <Empty text="Nothing planned for the next two weeks." />}
        </Section>

        <Section title={openCount ? `To do (${openCount})` : 'To do'}>
          {openCount ? (
            <List>{tasks.data!.slice(0, 5).map((t) => <TaskRow key={t.id} task={t} onEdit={() => setTask(t)} />)}</List>
          ) : <Empty text="No open tasks." />}
          <Button label="Add a task" icon="plus" kind="soft" onPress={() => setTask(newTask)} />
        </Section>

        <Section title="Shopping">
          {toBuy.length ? (
            <List>
              {toBuy.map(({ list, open }) => (
                <Row key={list.id} icon="shopping-bag" title={`${list.name} (${open.length})`} detail={open.map((i) => i.name).join(', ')}
                  href={{ pathname: '/home/shopping/[id]', params: { id: list.id } }} />
              ))}
            </List>
          ) : <Empty text="Nothing left to buy." />}
        </Section>

        <Section title="Manage">
          <List>
            <Row icon="check-square" title="Tasks and responsibilities" href="/home/tasks" />
            <Row icon="shopping-cart" title="Shopping lists" href="/home/shopping" />
            <Row icon="calendar" title="Calendar" href="/home/calendar" />
            <Row icon="folder" title="Family administration" href="/home/admin" />
          </List>
        </Section>
      </Screen>
      {task ? <TaskSheet initial={task} onClose={() => setTask(null)} /> : null}
      {event ? <EventSheet initial={event} onClose={() => setEvent(null)} /> : null}
    </>
  );
}
