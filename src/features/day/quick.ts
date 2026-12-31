import type { DayMark, RoutineItem } from '../../lib/types.ts';
import { isOn, roomFrom, toMinute, toTime, type Block, type Minute } from './plan.ts';

/** To get there. What takes no time, such as brushing teeth, may come out of that. */
const usual = 30, shortest = 10;
const five = (minute: number) => Math.ceil(minute / 5) * 5;
const meals = ['breakfast', 'lunch', 'dinner'];
const isMeal = (r: RoutineItem) => meals.includes(r.picture ?? '') || /breakfast|lunch|dinner/i.test(r.title);

export interface Quick { title: string; text: string; /** When someone should be ready, if that is still to come. */ ready: string | null; /** The short version of the routine, if they want it. */ marks: Pick<DayMark, 'item_id' | 'at' | 'minutes'>[] }

/**
 * Someone gets up, and there is an appointment before there is time for the whole routine: then the short version of it. Null if there is enough time.
 * The appointment stays where it is. A meal becomes something quick, what is short stays if it fits, and the rest is for afterwards.
 */
export function quickStart(routine: RoutineItem[], marks: DayMark[], day: string, now: Minute, events: (Block & { title: string; /** Minutes to get there, if that is known. */ way?: number | null })[]): Quick | null {
  const [first, ...later] = events.filter((e) => e.from > now).sort((a, b) => a.from - b.from);
  if (!first) return null;
  const markOf = (id: string) => marks.find((m) => m.item_id === id);
  const items = routine.filter((r) => !r.any_time && isOn(r, day) && !markOf(r.id)?.state && toMinute(r.starts) < first.from).sort((a, b) => a.starts.localeCompare(b.starts));
  const way = first.way ?? usual;
  const ready = first.from - way;
  // Nobody leaves without brushing their teeth.
  const latest = first.way ? ready + 5 : first.from - shortest;
  if (!items.length || now + 10 + items.reduce((n, r) => n + r.minutes, 0) <= ready) return null;

  const meal = items.find(isMeal);
  const out: Quick['marks'] = [];
  const [before, after]: RoutineItem[][] = [[], []];
  let at = five(now + 5);
  for (const r of items) {
    const minutes = r === meal ? Math.min(10, r.minutes) : r.minutes;
    if (minutes > 10 || at + minutes > (r.minutes <= 5 ? latest : ready)) { after.push(r); continue; }
    before.push(r);
    out.push({ item_id: r.id, at: toTime(at), minutes });
    at = five(at + minutes);
  }
  let then: Minute | null = five(first.to + (first.way ? way + 5 : 10));
  for (const r of after) {
    then = roomFrom(then, r.minutes, later);
    if (then === null) break;
    out.push({ item_id: r.id, at: toTime(then), minutes: r.minutes });
    then = five(then + r.minutes);
  }

  const by = ready > now ? toTime(ready) : null;
  const when = `${first.title} is at ${toTime(first.from)}`;
  const names = (list: RoutineItem[]) => list.map((r) => (r === meal ? 'something quick to eat' : r.title)).join(', then ');
  const rest = after.filter((r) => r !== meal);
  const waits = rest.length ? ` ${rest.length > 2 ? 'The rest' : rest.map((r) => r.title).join(' and ')} can wait until you’re back.` : '';
  if (meal && before.includes(meal)) return { title: now < 12 * 60 ? 'A banana-and-go kind of morning' : 'A banana-and-go kind of day', text: `${when}, so here’s the short version: ${names(before)}.${waits}`, ready: by, marks: out };
  if (meal) return { title: 'Grab and go', text: `${when}, and that’s soon.${before.length ? ` ${names(before)}, and go.` : ''} Take a banana or a snack with you, and have ${meal.title.toLowerCase()} when you’re back.${waits}`, ready: by, marks: out };
  return { title: 'A quick start', text: before.length ? `${when}, so here’s the short version: ${names(before)}.${waits}` : `${when}, and that’s soon.${waits}`, ready: by, marks: out };
}
