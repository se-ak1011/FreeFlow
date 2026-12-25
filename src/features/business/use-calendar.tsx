import { useState } from 'react';
import { useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import type { Entry } from '@/features/calendar/entries';
import { EventSheet, newEvent, type EventDraft } from '@/features/calendar/sheets';
import type { CalendarOf } from '@/features/calendar/use-calendar';
import type { BusinessTask } from '@/lib/types';
import { activeOnes, businessEntries, colourTags } from './calendar';
import { useBusinessChoice } from './choice';
import { TodoSheet } from './todos';

/** What the calendar at home has, but for the businesses. */
export function useBusinessCalendar(): CalendarOf {
  const { settings } = useCouple();
  const { mode } = useLook();
  const { all, list, business } = useBusinessChoice();
  const [editing, setEditing] = useState<EventDraft | null>(null);
  const [todo, setTodo] = useState<BusinessTask | null>(null);
  const active = activeOnes(list);
  const shown = active.length ? active : list;
  const hidden = settings.style.work?.hidden ?? [];
  const open = ({ source }: Entry) => {
    if (source.kind === 'event') setEditing(source.event);
    else if (source.kind === 'todo') setTodo(source.todo);
  };
  return {
    between: (from, to) => businessEntries(list, shown, from, to, hidden, mode),
    hidden, tags: colourTags(list).filter((t) => shown.some((b) => b.id === t.id)), loads: [all], events: all, open,
    add: (day) => setEditing({ ...newEvent(day), tag_id: (shown.find((b) => b.id === business?.id) ?? shown[0])?.id ?? null }),
    sheets: (
      <>
        {editing ? <EventSheet businesses={shown} initial={editing} onClose={() => setEditing(null)} /> : null}
        {todo ? <TodoSheet initial={todo} onClose={() => setTodo(null)} /> : null}
      </>
    ),
  };
}
