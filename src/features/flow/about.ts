import { addDays, dayLabel, fromDay, today } from '../../lib/dates.ts';
import { pounds, sum } from '../../lib/money.ts';
import type { Business, CheckIn, Child, EnergyDay, FlowAnswer, FlowPage, Goal, HouseEvent, HouseholdNote, JournalEntry, KidJob, KidWant, KidWish, MoneyItem, PersonalSettings, Pot, QuickNote, Reflection, RoutineItem, ShoppingList, Task } from '../../lib/types.ts';
import { businessMoney } from '../business/household.ts';
import { taxPot } from '../business/tax.ts';
import { entriesBetween, eventTime } from '../calendar/entries.ts';
import { levels } from '../energy/plan.ts';
import { timed, urgencyNow } from '../home/limits.ts';
import { ages } from '../kids/ages.ts';
import { monthRange, paymentsBetween } from '../money/schedule.ts';
import { numbers } from '../money/think.ts';

/** What someone can let Flow look at. `quiet`: off until they switch it on. */
export const looks = [
  { value: 'home', label: 'Household and calendar', named: 'the household and calendar' },
  { value: 'us', label: 'Goals', named: 'goals and agreements' },
  { value: 'money', label: 'Money', named: 'money' },
  { value: 'business', label: 'Business', named: 'businesses' },
  { value: 'kids', label: 'Kids', named: 'the kids', quiet: true },
  { value: 'me', label: 'My private space', named: 'the reader’s journal, feelings, energy and private notes', quiet: true },
] as const;
export type Look = (typeof looks)[number]['value'];

type Uses = Pick<PersonalSettings, 'money' | 'business' | 'style'>;
/** What there is to choose from: a space someone switched off has nothing to look at. */
export const looksFor = ({ money, business }: Uses) => looks.filter((l) => (l.value !== 'money' || money) && (l.value !== 'business' || business));
export const looksOn = (settings: Uses): Look[] => looksFor(settings).filter((l) => (settings.style.flow?.looks ? settings.style.flow.looks.includes(l.value) : !('quiet' in l))).map((l) => l.value);

/** Everything that was loaded. What someone didn't allow is never loaded, so it isn't here. */
export interface Seen {
  home?: { tasks: Task[]; lists: ShoppingList[]; notes: HouseholdNote[]; events: HouseEvent[]; routine: RoutineItem[] };
  us?: { goals: Goal[]; checkIns: CheckIn[] };
  money?: { items: MoneyItem[]; pots: Pot[]; businesses: Business[] };
  business?: { businesses: Business[]; me: string };
  kids?: { children: Child[]; jobs: KidJob[]; wishes: KidWish[]; wants: KidWant[]; balances: { child_id: string; points: number }[] };
  me?: { journal: JournalEntry[]; reflections: Reflection[]; notes: QuickNote[]; energy: EnergyDay | null };
}

const short = (text: string, most: number) => { const line = text.replace(/\s+/g, ' ').trim(); return line.length > most ? `${line.slice(0, most)}…` : line; };
/** A heading with lines below it, and how many were left out. */
const list = (title: string, lines: string[], most = 40) => (lines.length ? [`${title}:`, ...lines.slice(0, most).map((l) => `- ${l}`), ...(lines.length > most ? [`- and ${lines.length - most} more`] : [])] : [`${title}: none.`]);
const words = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(', ');

/** The app in words, as Flow gets it. `nameOf` gives "You" for the reader. */
export function describe(seen: Seen, who: { me: string; partner: string | null; page: string; clock: string; off: string[] }, nameOf: (id: string) => string, now = today()): string {
  const person = (id: string | null) => (id ? `for ${nameOf(id) === 'You' ? who.me : nameOf(id)}` : '');
  const soon = addDays(now, 21);
  const planned = (events: HouseEvent[]) => entriesBetween({ events, tags: [], tasks: [], notes: [], money: [] }, now, soon, '')
    .flatMap((e) => (e.source.kind === 'event' ? [words(`${e.from}${e.to > e.from ? ` to ${e.to}` : ''}: ${short(e.title, 120)}`, eventTime(e.source.event), person(e.person), e.source.event.place && `at ${short(e.source.event.place, 100)}`)] : []));
  const parts: string[] = [
    `Today: ${fromDay(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (${now}), ${who.clock}.`,
    `The reader is ${who.me}. ${who.partner ? `Their partner is ${who.partner}.` : 'Their partner hasn’t joined yet.'}`,
    `They are on the page: ${who.page}.`,
    who.off.length ? `Flow may not look at: ${who.off.join('; ')}.` : '',
  ];
  const { home, us, money, business, kids, me } = seen;
  if (home) {
    parts.push('', '== Household and calendar ==',
      ...list('Open tasks', home.tasks.map((t) => words(short(t.title, 150), person(t.assigned_to), t.due_on && `due ${t.due_on}`, { red: 'urgent', orange: 'soon', green: '' }[urgencyNow(timed(t), now)], t.event?.title && `before ${short(t.event.title, 80)}`))),
      ...list('Events in the next three weeks', planned(home.events)),
      ...list('Reminders', home.notes.filter((n) => n.kind === 'reminder' && !n.done_at).map((n) => words(short(n.title, 150), n.remind_on)), 20),
      ...home.lists.flatMap((l) => list(`To buy, on ${short(l.name, 60)}`, l.shopping_items.filter((i) => !i.purchased_at).map((i) => words(short(i.name, 80), i.quantity)))),
      ...list('Routine', home.routine.map((r) => `${r.starts.slice(0, 5)} ${short(r.title, 80)}, ${r.days.length === 7 ? 'every day' : `on ${r.days.map((d) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][d - 1]).join(' ')}`}`), 30));
  }
  if (us) {
    parts.push('', '== Us ==', us.checkIns[0] ? `Last check-in: ${us.checkIns[0].created_at.slice(0, 10)}.` : 'No check-ins yet.',
      ...list('Goals and agreements', us.goals.filter((g) => g.status === 'active').map((g) => `${words(`${g.kind}: ${short(g.title, 120)}`, g.target_on && `by ${g.target_on}`)}${g.goal_commitments.some((c) => !c.done_at) ? `. Still to do: ${g.goal_commitments.filter((c) => !c.done_at).map((c) => words(short(c.body, 120), person(c.assigned_to))).join('; ')}` : ''}`), 20));
  }
  if (money) {
    const month = businessMoney(money.businesses, ...monthRange(now.slice(0, 7)));
    parts.push('', '== Money ==', numbers({ items: money.items, pots: money.pots, business: month }, (id) => (nameOf(id) === 'You' ? who.me : nameOf(id)), now),
      ...list('To pay in the next two weeks', paymentsBetween(money.items.filter((i) => i.direction === 'out'), now, addDays(now, 14)).map(({ item, day }) => `${day}: ${short(item.title, 80)}, ${pounds(item.amount)}`), 25));
  }
  if (business) {
    parts.push('', '== Businesses ==');
    for (const b of business.businesses) {
      const pot = taxPot(b.business_entries, b.tax_rate, now);
      const owed = sum(b.business_entries.filter((e) => e.direction === 'in' && !e.paid).map((e) => e.amount));
      parts.push(`${b.name}, ${{ idea: 'an idea', building: 'being built', running: 'up and running', paused: 'paused' }[b.stage]}${b.owner_id ? `. Only ${b.owner_id === business.me ? who.me : who.partner ?? 'its owner'} can change it` : ', of both'}. ${short(b.about, 300)}`,
        `This tax year: ${pounds(pot.income)} earned, ${pounds(pot.expenses)} of expenses to claim, ${pounds(pot.pot)} to have put aside for tax. ${owed ? `Still to be paid by others: ${pounds(owed)}.` : ''}`,
        ...list('To do', b.business_tasks.filter((t) => !t.completed_at).map((t) => words(short(t.title, 150), t.due_on && `due ${t.due_on}`)), 25),
        ...list('Planned', planned(b.business_events.map((e) => ({ ...e, assigned_to: null, tag_id: null, voice_path: null, created_by: null, created_at: '' }))), 15));
    }
    if (!business.businesses.length) parts.push('None yet.');
  }
  if (kids) {
    parts.push('', '== Kids ==');
    for (const c of kids.children) {
      const wishes = kids.wishes.filter((w) => w.child_id === c.id && !w.got_at);
      parts.push(`${c.name}, ${ages.find((a) => a.value === c.age)?.label ?? ''} years old, ${kids.balances.find((b) => b.child_id === c.id)?.points ?? 0} points.`,
        ...list('Wishes', wishes.map((w) => words(short(w.title, 80), w.cost ? `${w.cost} points` : 'no points chosen yet')), 15),
        ...list('Asked to do', kids.wants.filter((w) => w.child_id === c.id && w.day >= now).map((w) => words(short(w.title, 80), dayLabel(w.day, now), w.answer ? `a grown-up said ${w.answer}` : 'waiting for an answer')), 10));
    }
    parts.push(...(kids.children.length ? list('Jobs', kids.jobs.map((j) => `${short(j.title, 80)}, ${j.points} points`), 20) : ['No kids’ space yet.']));
  }
  if (me) {
    const level = levels.find((l) => l.value === me.energy?.level);
    parts.push('', `== Private to ${who.me} ==`, level ? `Energy today: ${level.label.toLowerCase()}${me.energy!.symptoms.length ? `, with ${me.energy!.symptoms.join(', ')}` : ''}.` : '',
      ...list('Feelings and thoughts, newest first', me.reflections.slice(0, 12).map((r) => words(r.created_at.slice(0, 10), r.kind, Boolean(r.mood) && `mood ${r.mood} of 5`, short(r.body, 300)))),
      ...list('Journal, newest first', me.journal.slice(0, 8).map((j) => words(j.entry_date, short(`${j.title} ${j.body}`, 700)))),
      ...list('Quick notes', me.notes.slice(0, 15).map((n) => `${n.owner_id ? 'private' : 'shared'}: ${short(n.body, 300)}`)));
  }
  return parts.filter((p, i) => p || parts[i + 1]).join('\n').slice(0, 44_000);
}

/** Every page Flow can send someone to. */
export const pagesOf: Record<FlowPage, { href: string; name: string }> = {
  home: { href: '/home', name: 'Home' }, day: { href: '/day', name: 'Today' }, routine: { href: '/routine', name: 'Every day' }, household: { href: '/household', name: 'Household' },
  tasks: { href: '/household/tasks', name: 'Tasks' }, shopping: { href: '/household/shopping', name: 'Shopping' }, calendar: { href: '/calendar', name: 'Calendar' }, us: { href: '/us', name: 'Us' },
  interpreter: { href: '/us/interpreter', name: 'Interpreter' }, conversations: { href: '/us/conversations', name: 'Conversations' }, check_ins: { href: '/us/check-ins', name: 'Check-ins' },
  goals: { href: '/us/goals', name: 'Goals' }, profiles: { href: '/us/profiles', name: 'Communication profiles' }, money: { href: '/money', name: 'Money' }, papers: { href: '/papers', name: 'Family papers' },
  me: { href: '/me', name: 'Me' }, journal: { href: '/me/journal', name: 'Journal' }, reflections: { href: '/me/reflections', name: 'Reflections' }, insights: { href: '/me/insights', name: 'Insights' },
  business: { href: '/business', name: 'Business' }, business_calendar: { href: '/business/calendar', name: 'Business calendar' }, tax: { href: '/tax', name: 'Tax pot' }, clock: { href: '/clock', name: 'Clock' },
  reminders: { href: '/reminders', name: 'Reminders' }, notes: { href: '/notes', name: 'Quick notes' }, locked_notes: { href: '/locked', name: 'Locked notes' }, kids: { href: '/kids', name: 'Kids' },
  look: { href: '/look', name: 'Make it yours' }, settings: { href: '/account', name: 'Settings' },
};
/** What the page at this address is called: the most exact one that fits. */
export const pageAt = (path: string) => Object.values(pagesOf).filter((p) => path === p.href || path.startsWith(`${p.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.name ?? 'Home';
/** Where an answer leads, unless they are there already or don't use it. */
export function leadsTo(open: FlowPage | null, path: string, { money, business }: Uses) {
  const page = open ? pagesOf[open] : undefined;
  if (!page || page.href === path || (open === 'money' && !money) || (!business && ['business', 'business_calendar', 'tax'].includes(open!))) return null;
  return page;
}

export interface Offer { kind: FlowAnswer['offers'][number]['kind']; title: string; day: string | null; time: string | null; who: 'reader' | 'partner' | null }
export const kindNames = { task: 'Task', event: 'Event', shopping: 'Shopping', reminder: 'Reminder', note: 'Private note' } as const;
const isDay = (day: string | null): day is string => /^\d{4}-\d{2}-\d{2}$/.test(day ?? '') && !Number.isNaN(Date.parse(day!)) && new Date(`${day}T00:00:00Z`).toISOString().startsWith(day!);

/** What can really be added. Something with a day that doesn't exist or is long gone isn't offered at all. */
export function offersFrom(raw: FlowAnswer['offers'], hasPartner: boolean, now = today()): Offer[] {
  return raw.flatMap((o): Offer[] => {
    const title = o.title.replace(/\s+/g, ' ').trim().slice(0, 200);
    const day = isDay(o.day) && o.day >= now ? o.day : null;
    const dated = o.kind === 'event' || o.kind === 'reminder';
    if (!title || (o.day && !day) || (dated && !day)) return [];
    const shared = o.kind === 'task' || o.kind === 'event';
    return [{ kind: o.kind, title, day: dated || o.kind === 'task' ? day : null, time: o.kind === 'event' && /^([01]\d|2[0-3]):[0-5]\d$/.test(o.time ?? '') ? o.time : null, who: shared && (o.who === 'reader' || hasPartner) ? o.who : null }];
  }).slice(0, 8);
}

export type Said = { from: 'me'; text: string } | { from: 'flow'; answer: FlowAnswer; offers: Offer[]; /** Which of them were added. */ added: number[] };
/** The talk so far, as Flow gets it back. */
export const spoken = (turns: Said[]) => turns.slice(-30).map((t) => (t.from === 'me' ? t : {
  from: t.from,
  text: [t.answer.reply, t.offers.length ? `(You offered: ${t.offers.map((o, i) => `${kindNames[o.kind].toLowerCase()} "${o.title}"${o.day ? ` on ${o.day}` : ''}, ${t.added.includes(i) ? 'which they added' : 'not added'}`).join('; ')}.)` : ''].filter(Boolean).join(' ').slice(0, 4000),
}));
