import { addDays, dayLabel, daysBetween, today } from '../../lib/dates.ts';
import type { Business, BusinessTask, EventRepeat, FlowAction, FlowMemory, HouseEvent, HouseholdNote, Meal, RoutineItem, ShoppingItem, ShoppingList, Task, TaskStep } from '../../lib/types.ts';
import { inOrder } from '../home/inside.ts';
import { whenText } from '../us/ideas.ts';
import { ingredientsFrom } from '../meals/plan.ts';
import { isSerious } from '../home/serious.ts';

/** Money only comes from a photo: in a talk, Flow can't change it. */
export type Kind = FlowAction['kind'] | 'bill' | 'income' | 'earned' | 'spent';
export const kindNames: Record<Kind, string> = { task: 'To-do', step: 'Task', suggestion: 'Suggestion', event: 'Event', shopping: 'Shopping', reminder: 'Reminder', note: 'Private note', todo: 'Business to-do', routine: 'Routine', meal: 'Meal', memory: 'Only for you', bill: 'To pay', income: 'Money in', earned: 'Business income', spent: 'Business expense' };
const tables: Record<Kind, string> = { task: 'tasks', step: 'task_steps', suggestion: 'suggestions', event: 'events', shopping: 'shopping_items', reminder: 'household_notes', note: 'quick_notes', todo: 'business_tasks', routine: 'routine_items', meal: 'meals', memory: 'flow_memory', bill: 'money_items', income: 'money_items', earned: 'business_entries', spent: 'business_entries' };

/** What Flow can point at, and what it can be added to. */
export type Target =
  | { kind: 'task'; row: Task } | { kind: 'step'; row: TaskStep & { task_id: string } } | { kind: 'event'; row: HouseEvent } | { kind: 'shopping'; row: ShoppingItem } | { kind: 'reminder'; row: HouseholdNote }
  | { kind: 'todo'; row: BusinessTask } | { kind: 'routine'; row: RoutineItem } | { kind: 'meal'; row: Meal } | { kind: 'memory'; row: FlowMemory }
  | { kind: 'list'; row: ShoppingList } | { kind: 'business'; row: Business };
export interface Things {
  home?: { tasks: Task[]; lists: ShoppingList[]; notes: HouseholdNote[]; events: HouseEvent[]; routine: RoutineItem[]; meals: Meal[] };
  business?: { businesses: Business[]; me: string };
  memory?: FlowMemory[];
}
const letters: Record<Target['kind'], string> = { task: 'K', step: 'I', event: 'E', shopping: 'S', reminder: 'R', todo: 'B', routine: 'U', meal: 'D', memory: 'M', list: 'L', business: 'P' };

/** Short names for everything that Flow may change, such as K3. They are good for one question. A business of the partner has none. */
export function refsOf({ home, business, memory = [] }: Things, now = today()): Map<string, Target> {
  const mine = business?.businesses.filter((b) => !b.owner_id || b.owner_id === business.me) ?? [];
  const all: Target[] = [
    ...(home?.tasks ?? []).map((row) => ({ kind: 'task' as const, row })),
    ...(home?.tasks ?? []).flatMap((t) => inOrder(t.steps).map((s) => ({ kind: 'step' as const, row: { ...s, task_id: t.id } }))), ...(home?.events ?? []).map((row) => ({ kind: 'event' as const, row })),
    ...(home?.lists ?? []).map((row) => ({ kind: 'list' as const, row })), ...(home?.lists ?? []).flatMap((l) => l.shopping_items.filter((i) => !i.purchased_at)).map((row) => ({ kind: 'shopping' as const, row })),
    ...(home?.notes ?? []).filter((n) => n.kind === 'reminder' && !n.done_at).map((row) => ({ kind: 'reminder' as const, row })), ...(home?.routine ?? []).map((row) => ({ kind: 'routine' as const, row })),
    ...(home?.meals ?? []).filter((m) => m.day >= now).map((row) => ({ kind: 'meal' as const, row })),
    ...mine.map((row) => ({ kind: 'business' as const, row })), ...mine.flatMap((b) => b.business_tasks.filter((t) => !t.completed_at)).map((row) => ({ kind: 'todo' as const, row })),
    ...memory.map((row) => ({ kind: 'memory' as const, row })),
  ];
  const count: Partial<Record<Target['kind'], number>> = {};
  return new Map(all.map((t) => [`${letters[t.kind]}${count[t.kind] = (count[t.kind] ?? 0) + 1}`, t]));
}

type Values = Record<string, unknown>;
/** One thing Flow does or offers. It is worked out completely before anything happens, and holds what it takes to undo it. */
export interface Step {
  does: FlowAction['does']; kind: Kind; title: string; detail: string; table: string;
  /** Null for something new. */
  id: string | null; values: Values;
  /** How it was. For something deleted: the row to put back, if that is all there is to it. */
  before: Values | null;
  /** The reader asked for exactly this, and it can be undone, so it happens without another tap. */
  now: boolean;
  state: 'open' | 'done' | 'failed';
  /** The row that was made. */
  made?: string;
  /** Tasks that go inside a to-do, from this place in its list on. `made` once they are there. */
  inside?: { titles: string[]; from: number; made?: string[] };
}

const isDay = (day: string | null): day is string => /^\d{4}-\d{2}-\d{2}$/.test(day ?? '') && !Number.isNaN(Date.parse(day!)) && new Date(`${day}T00:00:00Z`).toISOString().startsWith(day!);
const timeOf = (time: string | null) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(time ?? '') ? time : null);
const inMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const clean = (text: string | null, most: number) => (text ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
const everyDay = [1, 2, 3, 4, 5, 6, 7];
const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const daysLabel = (days: number[]) => (days.length === 7 ? 'every day' : `on ${days.map((d) => dayNames[d - 1]).join(', ')}`);
const repeatNames: Record<EventRepeat, string> = { once: 'once', weekly: 'every week', monthly: 'every month', yearly: 'every year' };
const label = (day: string, now: string) => dayLabel(day, now).replace(/^(To|Ye)/, (s) => s.toLowerCase());

const tasksInside = (n: number) => `with ${n} ${n === 1 ? 'task' : 'tasks'} inside`;
const nextPlace = (task: Task) => Math.max(-1, ...task.steps.map((s) => s.place)) + 1;

/** `partner`: the other one, also a housemate. `own`: the space that only a housemate is in. `couple`: false for housemates and someone alone. */
export interface Ids { me: string; partner: { id: string; name: string } | null; relationshipId: string; own?: string; couple?: boolean }

/** What an answer comes down to, in the words of the database. Null when it can't be done: something that isn't there, a day that is gone, nothing that changes. */
export function stepFrom(a: FlowAction, refs: Map<string, Target>, { me, partner, relationshipId, own, couple = true }: Ids, now = today(), at = new Date().toISOString()): Step | null {
  const title = clean(a.title, a.kind === 'memory' ? 300 : a.kind === 'routine' ? 80 : a.kind === 'meal' ? 120 : 200);
  const details = (a.details ?? '').trim().slice(0, 1000);
  const day = isDay(a.day) && a.day >= now ? a.day : null;
  if (a.day && !day) return null;
  const time = timeOf(a.time);
  const until = timeOf(a.until);
  const who = a.who === 'reader' ? me : a.who === 'partner' && partner ? partner.id : null;
  // A housemate's own to-dos, plans and routine stay theirs, unless they are for the other one or for both.
  const alone = Boolean(own) && (a.kind === 'routine' || (a.kind === 'task' ? a.who === 'reader' : a.kind === 'event' && a.who !== 'both' && a.who !== 'partner'));
  const place = alone ? own! : relationshipId;
  // One of a couple can keep a to-do to themselves too.
  const kept = a.kind === 'task' && who === me && couple && Boolean(partner);
  const forWhom = alone || kept ? 'only you see it' : who === me ? 'for you' : who ? `for ${partner!.name}` : own && (a.kind === 'task' || a.kind === 'event') ? `you and ${partner?.name ?? 'your friend'} see it` : '';
  const days = a.days?.length && a.days.every((d) => everyDay.includes(d)) ? [...new Set(a.days)].sort((x, y) => x - y) : null;
  /** Tasks inside a to-do. The same words can be in there twice, so only empty ones go. */
  const inner = a.kind === 'task' ? (a.items ?? []).map((t) => clean(t, 200)).filter(Boolean).slice(0, 30) : [];
  const items = ingredientsFrom((a.items ?? []).join('\n'));
  const target = a.ref ? refs.get(a.ref) : undefined;
  const step = (kind: Kind, name: string, words: (string | false | null | undefined)[], rest: Pick<Step, 'id' | 'values' | 'before' | 'inside'>): Step => ({
    does: a.does, kind, title: name, detail: [kindNames[kind], ...words].filter(Boolean).join(', '), table: tables[kind], state: 'open',
    now: a.sure && (a.does !== 'remove' || Boolean(rest.before)), ...rest,
  });

  if (a.does === 'add') {
    if (!title) return null;
    const add = (values: Values, ...words: (string | false | null | undefined)[]) => step(a.kind, title, words, { id: null, values, before: null });
    const limit = day ? { due_on: day, limit_from: a.let_go ? day : now } : { due_on: null, limit_from: null };
    const weight = typeof a.serious === 'boolean' && { serious: a.serious };
    switch (a.kind) {
      case 'task': return { ...add({ relationship_id: place, title, description: details, assigned_to: alone ? null : who, ...(kept && { private_to: me }), start_urgency: a.urgency ?? 'green', ...limit, ...(a.let_go && limit.due_on && { let_go: true }), ...weight }, limit.due_on && (a.let_go ? `only ${label(limit.due_on, now)}` : `by ${label(limit.due_on, now)}`), forWhom, inner.length > 0 && tasksInside(inner.length)), ...(inner.length && { inside: { titles: inner, from: 0 } }) };
      case 'step': return target?.kind === 'task' ? step('step', title, [`in “${target.row.title}”`], { id: target.row.id, values: {}, before: null, inside: { titles: [title], from: nextPlace(target.row) } }) : null;
      case 'suggestion': return partner && couple ? add({ relationship_id: relationshipId, title, note: details, day, starts: day ? time : null }, `to ${partner.name}`, whenText(day, day ? time : null, now).replace(/^(To|Any)/, (s) => s.toLowerCase())) : null;
      case 'event': return day ? add({
        relationship_id: place, title, description: details, event_date: day, start_time: time, end_time: time && until && until >= time ? until : null, assigned_to: alone ? null : who, repeats: a.repeats ?? 'once',
      }, label(day, now), time && (until && until >= time ? `${time} to ${until}` : time), a.repeats && a.repeats !== 'once' && repeatNames[a.repeats], forWhom) : null;
      case 'shopping': {
        const list = target?.kind === 'list' ? target.row : [...refs.values()].find((t) => t.kind === 'list')?.row as ShoppingList | undefined;
        return add({ relationship_id: relationshipId, list_id: list?.id ?? null, name: title, quantity: '' }, target?.kind === 'list' && list?.name);
      }
      case 'reminder': return day ? add({ relationship_id: relationshipId, kind: 'reminder', title, body: details, remind_on: day }, label(day, now)) : null;
      case 'note': return add({ owner_id: me, body: details ? `${title}\n${details}` : title });
      case 'todo': {
        const all = [...refs.values()].flatMap((t) => (t.kind === 'business' ? [t.row] : []));
        const business = target?.kind === 'business' ? target.row : all.length === 1 ? all[0] : null;
        return business ? add({ business_id: business.id, title, description: details, start_urgency: a.urgency ?? 'green', due_on: day, limit_from: day ? now : null, ...weight }, business.name, day && `by ${label(day, now)}`) : null;
      }
      case 'routine': {
        const minutes = time && until && until > time ? Math.min(720, Math.max(5, inMinutes(until) - inMinutes(time))) : 30;
        return add({ relationship_id: place, title, starts: time ?? '09:00', minutes, any_time: !time, open_end: !(time && until && until > time), days: days ?? everyDay, for_kids: false }, time ?? 'any time', daysLabel(days ?? everyDay));
      }
      case 'meal': return day ? add({
        relationship_id: relationshipId, day, meal: a.meal ?? 'dinner', title, notes: details, ingredients: items, easy: a.easy ?? false, cook_id: who,
      }, label(day, now), (a.meal ?? 'dinner'), a.easy && 'easy', who && (who === me ? 'you cook' : `${partner!.name} cooks`)) : null;
      case 'memory': return add({ body: title });
    }
  }

  if (!target || target.kind === 'list' || target.kind === 'business') return null;
  const { kind, row } = target;
  const name = 'title' in row ? row.title : 'name' in row ? row.name : row.body;
  if (a.does === 'remove') {
    // Only what is whole in one row can be put back.
    const before = kind === 'memory' ? { body: row.body } : kind === 'shopping' ? { relationship_id: relationshipId, list_id: row.list_id, name: row.name, quantity: row.quantity }
      : kind === 'meal' ? { relationship_id: relationshipId, day: row.day, meal: row.meal, title: row.title, notes: row.notes, ingredients: row.ingredients, easy: row.easy, shopped: row.shopped, cook_id: row.cook_id } : kind === 'step' ? { relationship_id: relationshipId, task_id: row.task_id, title: row.title, place: row.place, done_at: row.done_at } : null;
    return step(kind, name, [kind === 'event' && row.repeats !== 'once' && 'every time', a.sure && before ? 'taken off' : 'delete this?'], { id: row.id, values: {}, before });
  }
  if (a.does === 'done') {
    const done = (values: Values, before: Values) => step(kind, name, [], { id: row.id, values, before });
    if (kind === 'task') return done({ completed_at: at, outcome_at: at, completed_by: own && row.relationship_id === own ? me : a.who === 'both' ? null : who ?? me, outcome: details }, { completed_at: null, outcome_at: null, completed_by: null, outcome: '' });
    if (kind === 'step') return done({ done_at: at }, { done_at: null });
    if (kind === 'todo') return done({ completed_at: at }, { completed_at: null });
    if (kind === 'shopping') return done({ purchased_at: at }, { purchased_at: null });
    if (kind === 'reminder') return done({ done_at: at }, { done_at: null });
    return null;
  }

  // A change. Only what is really different counts.
  const values: Values = {};
  const words: string[] = [];
  const set = (field: string, value: unknown, say?: string) => {
    const old = (row as unknown as Values)[field];
    if (JSON.stringify(typeof old === 'string' && field.match(/time$|^starts$/) ? old.slice(0, 5) : old) === JSON.stringify(value)) return;
    values[field] = value;
    if (say) words.push(say);
  };
  if (title && title !== name) set(kind === 'shopping' ? 'name' : kind === 'memory' ? 'body' : 'title', title, `was “${name}”`);
  if (details && (kind === 'task' || kind === 'todo' || kind === 'event')) set('description', details, 'with notes');
  if (details && kind === 'reminder') set('body', details, 'with notes');
  if (kind === 'task' || kind === 'todo') {
    if (day && day !== row.due_on) { const last = isSerious({ title: title ?? name, due_on: day, serious: a.serious ?? row.serious }); set('due_on', day, `now ${last ? 'by' : 'on'} ${label(day, now)}`); set('limit_from', last ? now : day); }
    else if (a.clear.includes('day')) { set('due_on', null, 'no date'); set('limit_from', null); }
    if (kind === 'task' && typeof a.let_go === 'boolean') set('let_go', a.let_go, a.let_go ? 'gone if it’s missed' : 'stays until it’s done');
    if (typeof a.serious === 'boolean') set('serious', a.serious, a.serious ? 'trouble if it’s late' : 'no trouble if it’s late');
    if (a.urgency) set('start_urgency', a.urgency, { green: 'not urgent', orange: 'soon', red: 'urgent' }[a.urgency]);
  }
  // What only one of them sees can't be for the other.
  const theirs = Boolean(own) && (kind === 'task' || kind === 'event') && row.relationship_id === own;
  if ((kind === 'task' || kind === 'event') && !theirs && a.who && (a.who !== 'partner' || partner)) {
    // What the partner wrote down stays with both.
    const keeps = kept && (row as Task).created_by === me;
    set('assigned_to', who, kept ? 'for you' : forWhom || 'for both of you');
    if (kind === 'task' && (keeps || (row as Task).private_to)) set('private_to', keeps ? me : null, keeps ? 'only you see it' : who === me ? '' : 'shared again');
  }
  if (kind === 'reminder' && day) set('remind_on', day, `now ${label(day, now)}`);
  if (kind === 'meal') {
    if (day) set('day', day, `now ${label(day, now)}`);
    if (a.meal) set('meal', a.meal, a.meal);
    if (details) set('notes', details, 'with notes');
    if (a.easy !== null && a.easy !== undefined) set('easy', a.easy, a.easy ? 'easy' : 'more work');
    if (a.who && (a.who !== 'partner' || partner)) set('cook_id', who, who === me ? 'you cook' : who ? `${partner!.name} cooks` : 'you both cook');
    // Something else to eat takes something else to buy.
    if (items.length || (title && title !== name)) set('ingredients', items, items.length ? 'other ingredients' : 'without ingredients');
    if (values.ingredients) set('shopped', false);
  }
  if (kind === 'routine') {
    if (time) set('starts', time, `now ${time}`);
    if (time && row.any_time) set('any_time', false, `now ${time}`);
    const starts = time ?? row.starts.slice(0, 5);
    if (until && until > starts) set('minutes', Math.min(720, Math.max(5, inMinutes(until) - inMinutes(starts))), `until ${until}`);
    if (until && until > starts && row.open_end) set('open_end', false, `until ${until}`);
    if (days) set('days', days, daysLabel(days));
    if (days && row.month_day) set('month_day', null);
    // A new time outside the hours it can move between leaves those behind.
    const from = values.starts as string | undefined;
    if (from && row.earliest && row.latest && (from < row.earliest.slice(0, 5) || inMinutes(from) + Number(values.minutes ?? row.minutes) > inMinutes(row.latest))) { set('earliest', null); set('latest', null); }
  }
  if (kind === 'event') {
    // Moving one time of something that repeats would move them all, and lose the ones before.
    if (day && row.repeats === 'once') {
      set('event_date', day, `now ${label(day, now)}`);
      if (row.end_date) set('end_date', addDays(day, daysBetween(row.event_date, row.end_date)));
    }
    if (a.clear.includes('time')) { set('start_time', null, 'all day'); set('end_time', null); }
    else if (time || until) {
      const start = time ?? row.start_time?.slice(0, 5) ?? null;
      // It takes as long as it did, unless that goes past midnight.
      const length = row.start_time && row.end_time ? inMinutes(row.end_time) - inMinutes(row.start_time) : null;
      const end = start && until && until >= start ? until : start && time && length !== null && inMinutes(start) + length < 1440
        ? `${String(Math.floor((inMinutes(start) + length) / 60)).padStart(2, '0')}:${String((inMinutes(start) + length) % 60).padStart(2, '0')}` : null;
      if (start) { set('start_time', start, `at ${start}`); set('end_time', end, until ? `until ${until}` : undefined); }
    }
    if (day && row.repeats !== 'once' && !Object.keys(values).length) return null;
  }
  const fields = Object.keys(values);
  const more = kind === 'task' && inner.length > 0;
  if (!fields.length && !more) return null;
  if (more) words.push(tasksInside(inner.length));
  return step(kind, title || name, words, { ...(more && { inside: { titles: inner, from: nextPlace(row) } }), id: row.id, values, before: Object.fromEntries(fields.map((f) => [f, (row as unknown as Values)[f] ?? null])) });
}
