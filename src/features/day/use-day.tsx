import { useEffect, useState } from 'react';
import { useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useBusinessCalendar } from '@/features/business/use-calendar';
import { useMyBusinesses, useOwnerOf } from '@/features/business/whose';
import { openTodos } from '@/features/business/todos';
import { entriesBetween, onDay, type Entry } from '@/features/calendar/entries';
import { useCalendar } from '@/features/calendar/use-calendar';
import { useEvents, useEventTags, useHouseholdNotes, useOpenTasks } from '@/features/dashboard/data';
import { useDays } from '@/features/energy/api';
import { leftToday } from '@/features/energy/plan';
import { byUrgency, timed, urgencyNow } from '@/features/home/limits';
import { today } from '@/lib/dates';
import { useMeals } from '@/features/meals/api';
import { withMeal } from '@/features/meals/plan';
import { useMarks, useRoutine, useWants } from './api';
import { lengthOf, planDay, type Fixed, type Loose, type Minute } from './plan';

const minuteNow = (): Minute => new Date().getHours() * 60 + new Date().getMinutes();
/** The time of day in minutes. Only changes once a minute. */
export function useMinute(): Minute {
  const [minute, setMinute] = useState(minuteNow);
  useEffect(() => {
    const timer = setInterval(() => setMinute(minuteNow()), 5000);
    return () => clearInterval(timer);
  }, []);
  return minute;
}

/** So many tasks are enough for a day. Less when you said your energy is low. */
const enough = 4;

/** One day of the two of you, with everything on it. */
export function useDay(day: string) {
  const { me, partner, settings } = useCouple();
  const { accents, mode } = useLook();
  const minute = useMinute();
  const calendar = useCalendar(day.slice(0, 4));
  const work = useBusinessCalendar();
  const [events, tags, tasks, notes] = [useEvents(day.slice(0, 4)), useEventTags(), useOpenTasks(), useHouseholdNotes()];
  const [routine, marks, wants] = [useRoutine(), useMarks(day), useWants()];
  const meals = useMeals().data ?? [];
  const businesses = useMyBusinesses();
  const ownerOf = useOwnerOf();
  const energy = useDays().data?.find((d) => d.day === day);
  const isToday = day === today();

  const home = onDay(entriesBetween({ events: events.data ?? [], tags: tags.data ?? [], tasks: [], notes: notes.data ?? [], money: [] }, day, day, accents.calendar.strong, [], mode), day);
  const atWork = settings.business ? onDay(work.between(day, day), day).filter((e) => e.source.kind === 'event') : [];
  const entries = new Map<string, { entry: Entry; open: () => void }>();
  const fixed: Fixed[] = [];
  const allDay: { key: string; title: string; color: string; open: () => void }[] = [];
  const add = (kind: Fixed['kind'], open: (entry: Entry) => void) => (entry: Entry) => {
    const event = entry.source.kind === 'event' ? entry.source.event : null;
    // Something over several days has its time on the first.
    if (!event?.start_time || entry.from !== day) return allDay.push({ key: entry.key, title: entry.title, color: entry.color, open: () => open(entry) });
    entries.set(entry.key, { entry, open: () => open(entry) });
    const block = lengthOf(event.start_time, event.end_time);
    return fixed.push({ id: entry.key, title: entry.title, color: entry.color, person: kind === 'work' && ownerOf(event.tag_id) ? partner?.id ?? null : entry.person, kind, shared: kind === 'event' && !entry.person, ...block, to: entry.to > day ? 24 * 60 : block.to });
  };
  home.forEach(add('event', calendar.open));
  atWork.forEach(add('work', work.open));

  const mine = (tasks.data ?? []).filter((t) => (!t.assigned_to || t.assigned_to === me.id) && (isToday || t.due_on === day));
  const todos = settings.business ? openTodos(businesses).filter((t) => (isToday ? t.urgency !== 'green' : t.due_on === day)) : [];
  const loose: Loose[] = [
    ...mine.map((t) => ({ id: t.id, title: t.title, urgency: urgencyNow(timed(t)), due: t.due_on, person: t.assigned_to, kind: 'task' as const })),
    ...todos.map((t) => ({ id: t.id, title: t.title, urgency: t.urgency, due: t.due_on, person: null, kind: 'todo' as const })),
  ].sort(byUrgency);
  const most = isToday && settings.energy && energy?.level ? Math.min(enough, leftToday(energy)) : enough;
  const asked = (wants.data ?? []).filter((w) => w.day === day);
  const plan = planDay({ day, now: isToday ? minute : null, fixed, routine: (routine.data ?? []).map((r) => ({ ...r, title: withMeal(r.title, meals, day) })), marks: marks.data ?? [], wants: asked, loose, most });
  return {
    ...plan, minute: isToday ? minute : null, isToday, allDay, entries, marks: marks.data ?? [], routine: routine.data ?? [],
    tasks: tasks.data ?? [], todos, /** What the kids asked for and nobody answered. */ asked: asked.filter((w) => !w.answer),
    /** Fewer tasks because of low energy. */ gentle: most < enough,
    loads: [events, tags, tasks, notes, routine, marks, wants], calendar,
    sheets: <>{calendar.sheets}{work.sheets}</>,
  };
}
export type Day = ReturnType<typeof useDay>;
