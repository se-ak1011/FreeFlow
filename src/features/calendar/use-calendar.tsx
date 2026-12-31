import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Screen, useAccent, useLook } from '@/components/ui';
import { useCouple, useMine, useSettings } from '@/features/account/session';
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

type Whose = 'all' | 'shared' | 'me' | 'partner';

/** What a calendar needs, whichever one it is. */
export interface CalendarOf {
  between: (from: string, to: string) => Entry[]; hidden: string[]; tags: EventTag[];
  loads: ComponentProps<typeof Screen>['loads']; events: { isPending: boolean; isLoading: boolean };
  open: (entry: Entry) => void; /** With everything there is to say about it. */ add: (day: string, time?: string, title?: string) => void;
  /** Only a name and maybe a time. */ quick: (day: string, title: string, time: string | null) => Promise<unknown>; sheets: ReactNode;
  /** Whose: everybody's, what is for both, or one of the two. Only for a couple. */
  who?: { value: Whose; options: { value: Whose; label: string }[]; onChange: (value: Whose) => void };
  /** Only to look at. */
  fixed?: boolean;
}

/** Everything there is on a range of days in `year`, and the sheets to change it. */
export function useCalendar(year?: string, /** Also what someone leaves out of their calendar. */ all = false): CalendarOf {
  const { settings, change } = useSettings();
  const { me, partner, couple } = useCouple();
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
  const whose: Whose = couple && partner ? settings.style.calendar?.who ?? 'all' : 'all';
  /** Whose something new is, for someone who looks at one of the two. */
  const person = whose === 'me' ? me.id : whose === 'partner' ? partner!.id : null;
  const who = couple && partner ? {
    value: whose, options: [{ value: 'all' as const, label: 'Everything' }, { value: 'shared' as const, label: 'Shared' }, { value: 'me' as const, label: 'Mine' }, { value: 'partner' as const, label: `${partner.display_name}’s` }],
    onChange: (value: Whose) => void change({ style: { ...settings.style, calendar: { ...settings.style.calendar, who: value === 'all' ? undefined : value } } }),
  } : undefined;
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
  return { between, hidden, tags: tags.data ?? [], loads: [tags, tasks, notes, money], events, open, sheets, who,
    add: (day, time, title = '') => setEditing({ ...newEvent(day), title, start_time: time ?? null, assigned_to: person }), quick: (day, title, start_time) => saveEvent(mine, { ...newEvent(day), title, start_time, assigned_to: person }) };
}

/** What someone chose to see of it. Home and the other pages still know everything. */
export function useSeen(calendar: CalendarOf): CalendarOf {
  const { who, between } = calendar;
  const { me } = useCouple();
  if (!who || who.value === 'all') return calendar;
  const fits = ({ person }: Entry) => (who.value === 'shared' ? !person : who.value === 'me' ? person === me.id : Boolean(person) && person !== me.id);
  return { ...calendar, between: (from, to) => between(from, to).filter(fits) };
}
