import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Screen, useAccent, useLook } from '@/components/ui';
import { useCouple, useMine } from '@/features/account/session';
import { useEvents, useEventTags, useHouseholdNotes, useMoney, useOpenTasks } from '@/features/dashboard/data';
import { saveEvent } from '@/features/home/api';
import { NoteSheet, TaskSheet } from '@/features/home/parts';
import { useBirthdays } from '@/features/profile/api';
import { BirthdaySheet } from '@/features/profile/birthday';
import type { EventTag } from '@/lib/types';
import { entriesBetween, type Entry } from './entries';
import { EventSheet, newEvent, type EventDraft } from './sheets';

/** Payments are left out until someone asks for them: they come back every month. */
export const hiddenAtFirst = ['money'];

/** What a calendar needs, whichever one it is. */
export interface CalendarOf {
  between: (from: string, to: string) => Entry[]; hidden: string[]; tags: EventTag[];
  loads: ComponentProps<typeof Screen>['loads']; events: { isPending: boolean };
  open: (entry: Entry) => void; /** With everything there is to say about it. */ add: (day: string, time?: string, title?: string) => void;
  /** Only a name and maybe a time. */ quick: (day: string, title: string, time: string | null) => Promise<unknown>; sheets: ReactNode;
  /** Only to look at. */
  fixed?: boolean;
}

/** Everything there is on a range of days in `year`, and the sheets to change it. */
export function useCalendar(year?: string, /** Also what someone leaves out of their calendar. */ all = false): CalendarOf {
  const { settings } = useCouple();
  const { relationshipId: mine } = useMine();
  const accent = useAccent();
  const { mode } = useLook();
  const events = useEvents(year);
  const tags = useEventTags();
  const tasks = useOpenTasks();
  const notes = useHouseholdNotes();
  const money = useMoney();
  const people = useBirthdays();
  const [editing, setEditing] = useState<EventDraft | null>(null);
  const [opened, setOpened] = useState<Entry['source'] | null>(null);
  const hidden = all ? [] : settings.style.calendar?.hidden ?? hiddenAtFirst;
  const between = (from: string, to: string) => entriesBetween({
    events: events.data ?? [], tags: tags.data ?? [], tasks: tasks.data ?? [], notes: notes.data ?? [], money: settings.money ? money.data ?? [] : [], people,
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
      {opened?.kind === 'birthday' ? <BirthdaySheet id={opened.id} onPlan={(event) => { setOpened(null); setEditing(event); }} onClose={() => setOpened(null)} /> : null}
      {opened?.kind === 'reminder' ? <NoteSheet initial={opened.note} onClose={() => setOpened(null)} /> : null}
    </>
  );
  return { between, hidden, tags: tags.data ?? [], loads: [tags, tasks, notes, money], events, open, sheets,
    add: (day, time, title = '') => setEditing({ ...newEvent(day), title, start_time: time ?? null }), quick: (day, title, start_time) => saveEvent(mine, { ...newEvent(day), title, start_time }) };
}
