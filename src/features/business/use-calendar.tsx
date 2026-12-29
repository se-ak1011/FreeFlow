import { useState } from 'react';
import { useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { eventTime, type Entry } from '@/features/calendar/entries';
import { EventSheet, newEvent, type EventDraft } from '@/features/calendar/sheets';
import type { CalendarOf } from '@/features/calendar/use-calendar';
import { dayLabel } from '@/lib/dates';
import type { BusinessTask } from '@/lib/types';
import { saveBusinessEvent } from './api';
import { activeOnes, businessEntries, colourTags } from './calendar';
import { useBusinessChoice } from './choice';
import { LookSheet } from './look-sheet';
import { TodoSheet } from './todos';
import { useOwnerOf } from './whose';

/** What the calendar at home has, but for the businesses. */
export function useBusinessCalendar(): CalendarOf {
  const { settings } = useCouple();
  const { mode } = useLook();
  const { all, list, business } = useBusinessChoice();
  const [editing, setEditing] = useState<EventDraft | null>(null);
  const [todo, setTodo] = useState<BusinessTask | null>(null);
  const active = activeOnes(list);
  const shown = active.length ? active : list;
  const ownerOf = useOwnerOf();
  const own = shown.filter((b) => !ownerOf(b.id));
  const hidden = settings.style.work?.hidden ?? [];
  const open = ({ source }: Entry) => {
    if (source.kind === 'event') setEditing(source.event);
    else if (source.kind === 'todo') setTodo(source.todo);
  };
  const owner = ownerOf(editing?.tag_id);
  const which = (own.find((b) => b.id === business?.id) ?? own[0])?.id ?? null;
  return {
    between: (from, to) => businessEntries(list, shown, from, to, hidden, mode),
    hidden, tags: colourTags(list).filter((t) => shown.some((b) => b.id === t.id)), loads: [all], events: all, open, fixed: shown.length > 0 && !own.length,
    add: (day, time, title = '') => setEditing({ ...newEvent(day), title, start_time: time ?? null, tag_id: which }),
    quick: (day, title, start_time) => saveBusinessEvent({ ...newEvent(day), title, start_time, tag_id: which }),
    sheets: (
      <>
        {editing && owner ? <LookEvent event={editing} owner={owner} onClose={() => setEditing(null)} /> : editing ? <EventSheet businesses={own} initial={editing} onClose={() => setEditing(null)} /> : null}
        {todo ? <TodoSheet initial={todo} onClose={() => setTodo(null)} /> : null}
      </>
    ),
  };
}

function LookEvent({ event, owner, onClose }: { event: EventDraft; owner: string; onClose: () => void }) {
  const until = event.end_date ? ` to ${dayLabel(event.end_date)}` : '';
  return <LookSheet title={event.title} owner={owner} onClose={onClose} lines={[['When', [dayLabel(event.event_date) + until, eventTime(event)].filter(Boolean).join(', ')], ['Comes back', event.repeats !== 'once' && `Every ${{ weekly: 'week', monthly: 'month', yearly: 'year' }[event.repeats]}`], ['Where', event.place], ['Notes', event.description]]} />;
}
