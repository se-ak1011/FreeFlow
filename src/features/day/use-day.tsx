import { useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { useBusinessCalendar } from '@/features/business/use-calendar';
import { useMyBusinesses, useOwnerOf } from '@/features/business/whose';
import { openTodos } from '@/features/business/todos';
import { entriesBetween, onDay, type Entry } from '@/features/calendar/entries';
import { useCalendar } from '@/features/calendar/use-calendar';
import { useEvents, useEventTags, useHouseholdNotes, useOpenTasks } from '@/features/dashboard/data';
import { useDays } from '@/features/energy/api';
import { leftToday } from '@/features/energy/plan';
import { byUrgency, nearing, urgencyNow, waits } from '@/features/home/limits';
import { isDeadline } from '@/features/home/serious';
import { today } from '@/lib/dates';
import type { Startable } from '@/features/busy/api';
import { useBusy } from '@/features/busy/provider';
import { marksWith, reallyWas } from '@/features/busy/busy';
import { useBirthdays } from '@/features/profile/api';
import { useMeals } from '@/features/meals/api';
import { withMeal } from '@/features/meals/plan';
import { useDayStarted, useMarks, useRoutine, useWants } from './api';
import { useMinute } from './minute';
import { fromWaking, kidsFromWaking, sinceUp } from './morning';
import { useMorning } from './use-morning';
import { isOn, lengthOf, planDay, taskLength, toMinute, type Fixed, type Loose, type Minute, type Slot } from './plan';

export type Whose = 'home' | 'me' | 'partner';
/** Whose day someone looks at, on Home and on its own page alike. */
export function useWhose() {
  const { me, partner: other, couple } = useCouple();
  // Housemates have days of their own.
  const partner = couple ? other : null;
  const { settings, change } = useSettings();
  const whose: Whose = partner ? settings.style.day ?? 'home' : 'home';
  return {
    whose, person: whose === 'me' ? me.id : whose === 'partner' ? partner!.id : null,
    choose: (next: Whose) => void change({ style: { ...settings.style, day: next === 'home' ? undefined : next } }),
    options: partner ? [{ value: 'home' as Whose, label: 'Household' }, { value: 'me' as Whose, label: 'Me' }, { value: 'partner' as Whose, label: partner.display_name }] : null,
  };
}

/** Something being made longer or shorter right now, so that everything else already moves along. */
export interface Stretch { id: string; to: Minute }

/** One day of the two of you, with everything on it. */
export function useDay(day: string, stretch: Stretch | null = null) {
  const { me, partner, settings, relationshipId, kind, own } = useCouple();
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
  const busy = useBusy();
  const morning = useMorning();
  const people = useBirthdays();

  const home = onDay(entriesBetween({ events: events.data ?? [], tags: tags.data ?? [], tasks: [], notes: notes.data ?? [], money: [], people }, day, day, accents.calendar.strong, [], mode), day);
  const atWork = settings.business ? onDay(work.between(day, day), day).filter((e) => e.source.kind === 'event') : [];
  const known = marks.data ?? [];
  const entries = new Map<string, { entry: Entry; open: () => void; /** Of the event, whichever day it is. */ id: string; /** To make it longer: nothing for what isn't yours. */ ends?: { kind: Fixed['kind']; id: string; repeats: boolean } }>();
  const fixed: Fixed[] = [];
  const allDay: { key: string; title: string; color: string; person: string | null; kind: Fixed['kind']; open: () => void }[] = [];
  const add = (kind: Fixed['kind'], open: (entry: Entry) => void) => (entry: Entry) => {
    const event = entry.source.kind === 'event' ? entry.source.event : null;
    const theirs = kind === 'work' && ownerOf(event?.tag_id);
    // Someone's business is theirs, not everybody's.
    const person = theirs ? partner?.id ?? null : kind === 'work' ? me.id : entry.person;
    // Something over several days has its time on the first.
    if (!event?.start_time || entry.from !== day) return allDay.push({ key: entry.key, title: entry.title, color: entry.color, person, kind, open: () => open(entry) });
    const goesOn = entry.to > day;
    entries.set(entry.key, { id: event.id, entry, open: () => open(entry), ends: theirs || goesOn ? undefined : { kind, id: event.id, repeats: event.repeats !== 'once' } });
    const block = lengthOf(event.start_time, event.end_time);
    // One time of something that repeats can take longer than the others.
    const minutes = known.find((m) => m.item_id === event.id)?.minutes;
    const was = reallyWas(busy.all, event.id, day, isToday ? minute : null);
    const planned = goesOn ? 24 * 60 : minutes ? block.from + minutes : block.to;
    // Someone who is still at the dentist makes the rest of the day move along, and so does being out early.
    const to = stretch?.id === entry.key ? stretch.to : !was ? planned : was.running ? Math.max(planned, was.to) : Math.max(block.from + 5, was.to);
    return fixed.push({ id: entry.key, title: entry.title, color: entry.color, person, kind, shared: kind === 'event' && !entry.person, from: block.from, to, ...(!event.end_time && !minutes && !was && !goesOn && { open: true }) });
  };
  home.forEach(add('event', calendar.open));
  atWork.forEach(add('work', work.open));

  // What only has to be done by a day is in a banner, until someone adds it to this one. What was moved to a later day isn't here before.
  const added = (id: string) => known.some((m) => m.item_id === id && (m.state === 'today' || (m.at && m.state !== 'skipped')));
  const isFor = (t: Parameters<typeof isDeadline>[0] & Parameters<typeof waits>[0] & { id: string }) => added(t.id) || (!isDeadline(t) && (isToday ? !waits(t, day) : t.due_on === day));
  const open = (tasks.data ?? []).filter(isFor);
  const todos = settings.business ? openTodos(businesses).filter(isFor) : [];
  // What someone chose for this day, or for one before it that they didn't get to. Everything else can wait for as long as it likes.
  const forToday = (t: { id: string; due_on: string | null }) => added(t.id) || Boolean(t.due_on && t.due_on <= day);
  // A housemate's own things are in a space of their own.
  const onlyTheirs = (t: { private_to?: string | null; relationship_id?: string }) => Boolean(t.private_to) || (kind === 'housemates' && t.relationship_id === own?.id);
  const loose: Loose[] = [
    ...(routine.data ?? []).filter((r) => r.any_time && isOn(r, day)).map((r) => ({ id: r.id, title: r.title, person: r.private_to ?? null, own: Boolean(r.private_to), today: true, kind: 'routine' as const })),
    ...open.map((t) => ({ id: t.id, title: t.title, urgency: urgencyNow(t), due: t.due_on, person: t.assigned_to, own: onlyTheirs(t), today: forToday(t), kind: 'task' as const })).sort(byUrgency),
    ...todos.map((t) => ({ id: t.id, title: t.title, urgency: t.urgency, due: t.due_on, person: me.id, today: forToday(t), kind: 'todo' as const })),
  ];
  const gentle = isToday && ((settings.energy && energy?.level ? leftToday(energy) < 3 : false) || morning.started?.felt === 'poorly' || morning.started?.felt === 'tired');
  const asked = (wants.data ?? []).filter((w) => w.day === day);
  // Up later than usual: then breakfast is later too.
  const items = routine.data ?? [];
  // Someone who already ticks things off is up, even if they never said so.
  const going = !morning.started && items.some((r) => !r.for_kids && known.some((m) => m.item_id === r.id && m.state === 'done'));
  const up = isToday && !going ? morning.up : null;
  const lasting = marksWith(sinceUp(known, items, up), busy.all, day, isToday ? minute : null, items, taskLength);
  const kidsUp = useDayStarted(relationshipId, day).data;
  const kids = kidsFromWaking(items, lasting, day, kidsUp ? toMinute(kidsUp) : null);
  // Someone's own day begins when they do, with everything that is still to do. Only who didn't say when that was goes by whoever was up first.
  const moved = up !== null ? fromWaking(items, lasting, day, up) : items.map((r) => kids.find((k) => k.id === r.id) ?? r);
  const plan = planDay({ day, fixed, routine: moved.map((r) => ({ ...r, title: withMeal(r.title, meals, day) })), marks: lasting, wants: asked, loose, up });
  /** What Start needs to know about something of today that is yours to do. Nothing for the rest. */
  const startable = (slot: Pick<Slot, 'id' | 'title' | 'kind' | 'person' | 'own' | 'done' | 'from' | 'to' | 'open'>): Startable | null => {
    if (!isToday || slot.done || slot.kind === 'want' || (slot.person && slot.person !== me.id)) return null;
    // An appointment ends when it ends. The rest takes as long as it takes from now on.
    const minutes = slot.open || slot.kind === 'task' || slot.kind === 'todo' ? undefined : slot.kind === 'routine' ? slot.to - slot.from : slot.to - minute;
    return { kind: slot.kind, item_id: entries.get(slot.id)?.id ?? slot.id, title: slot.title, minutes: minutes && minutes > 0 ? minutes : undefined, own: slot.own };
  };
  // An appointment, or a to-do someone gave a time, comes closer in colour. The routine has no hurry.
  const slots = plan.slots.map((s): Slot => {
    const near = isToday && !s.done && s.kind !== 'routine' && s.kind !== 'want' ? nearing(s.from - minute) : undefined;
    return near ? { ...s, urgency: [{ urgency: near }, { urgency: s.urgency ?? near }].sort(byUrgency)[0].urgency } : s;
  });
  return {
    slots, /** For this day, at any time. */ anytime: plan.loose.filter((l) => l.today), /** For no day in particular. */ later: plan.loose.filter((l) => !l.today), startable, minute: isToday ? minute : null, isToday, allDay, entries, marks: known, routine: routine.data ?? [],
    tasks: tasks.data ?? [], todos, /** What the kids asked for and nobody answered. */ asked: asked.filter((w) => !w.answer),
    /** What somebody is doing right now, by what it is about. */ running: [...busy.mine, ...busy.theirs].flatMap((a) => (isToday && a.item_id ? [a.item_id] : [])),
    /** Low energy, or a bad night: nothing has to. */ gentle,
    loads: [events, tags, tasks, notes, routine, marks, wants], calendar,
    sheets: <>{calendar.sheets}{work.sheets}</>,
  };
}
export type Day = ReturnType<typeof useDay>;
