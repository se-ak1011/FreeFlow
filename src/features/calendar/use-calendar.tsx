import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useAccent, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useEvents, useEventTags, useHouseholdNotes, useMoney, useOpenTasks } from '@/features/dashboard/data';
import { NoteSheet, TaskSheet } from '@/features/home/parts';
import { entriesBetween, type Entry } from './entries';
import { EventSheet, newEvent, type EventDraft } from './sheets';

/** Payments are left out until someone asks for them: they come back every month. */
export const hiddenAtFirst = ['money'];

/** Everything there is on a range of days in `year`, and the sheets to change it. */
export function useCalendar(year?: string) {
  const { settings } = useCouple();
  const accent = useAccent();
  const { mode } = useLook();
  const events = useEvents(year);
  const tags = useEventTags();
  const tasks = useOpenTasks();
  const notes = useHouseholdNotes();
  const money = useMoney();
  const [editing, setEditing] = useState<EventDraft | null>(null);
  const [opened, setOpened] = useState<Entry['source'] | null>(null);
  const hidden = settings.style.calendar?.hidden ?? hiddenAtFirst;
  const between = (from: string, to: string) => entriesBetween({
    events: events.data ?? [], tags: tags.data ?? [], tasks: tasks.data ?? [], notes: notes.data ?? [], money: settings.money ? money.data ?? [] : [],
  }, from, to, accent.strong, hidden, mode);
  const open = ({ source }: Entry) => {
    if (source.kind === 'event') setEditing(source.event);
    else if (source.kind === 'money') router.push('/money');
    else setOpened(source);
  };
  const sheets: ReactNode = (
    <>
      {editing ? <EventSheet initial={editing} onClose={() => setEditing(null)} /> : null}
      {opened?.kind === 'task' ? <TaskSheet initial={opened.task} onClose={() => setOpened(null)} /> : null}
      {opened?.kind === 'reminder' ? <NoteSheet initial={opened.note} onClose={() => setOpened(null)} /> : null}
    </>
  );
  return { between, hidden, tags: tags.data ?? [], loads: [tags, tasks, notes, money], events, open, add: (day: string) => setEditing(newEvent(day)), sheets };
}
