import { addDays, dayLabel, fromDay, today } from '../../lib/dates.ts';
import { pounds, sum } from '../../lib/money.ts';
import type { Morning, PartnerNotes, SpaceKind, SplitBill, AboutMe, Activity, Business, CheckIn, Child, EnergyDay, FlowAnswer, FlowMemory, FlowPage, FridgeItem, Goal, HouseEvent, HouseholdNote, JournalEntry, KidJob, KidWant, KidWish, Meal, MoneyItem, PersonalSettings, Pot, QuickNote, Reflection, RoutineItem, ShoppingList, Suggestion, Task } from '../../lib/types.ts';
import { clockOf } from '../busy/busy.ts';
import { businessMoney } from '../business/household.ts';
import { taxPot } from '../business/tax.ts';
import { aboutFields, birthdayText } from '../profile/about.ts';
import { eventTime } from '../calendar/entries.ts';
import { levels } from '../energy/plan.ts';
import { toPay } from '../money/by-hand.ts';
import { isSerious } from '../home/serious.ts';
import { inOrder } from '../home/inside.ts';
import { urgencyNow } from '../home/limits.ts';
import { ideaStage, isLive, saidText } from '../us/ideas.ts';
import { ages } from '../kids/ages.ts';
import { known, mealKinds } from '../meals/plan.ts';
import { muchOf } from '../fridge/fridge.ts';
import { moneyNow, type Balance } from '../money/now.ts';
import { openDues, type Due } from '../money/split.ts';
import { monthRange, paymentDates, paymentsBetween } from '../money/schedule.ts';
import { numbers } from '../money/think.ts';
import { fromWaking, parts as sleepParts, type Sleep } from '../day/morning.ts';
import { toMinute } from '../day/plan.ts';
import { oftenLabel } from '../day/routine.ts';
import { daysLabel, kindNames, refsOf, type Step } from './steps.ts';

/** What someone can let Flow look at. `quiet`: off until they switch it on. */
export const looks = [
  { value: 'home', label: 'Household and calendar', named: 'the household and calendar' },
  { value: 'us', label: 'Profiles, goals and suggestions', named: 'profiles, goals, agreements and suggestions' },
  { value: 'money', label: 'Money', named: 'money' },
  { value: 'business', label: 'Business', named: 'businesses' },
  { value: 'kids', label: 'Kids', named: 'the kids', quiet: true },
  { value: 'me', label: 'My private space', named: 'the reader’s journal, feelings, energy and private notes', quiet: true },
] as const;
export type Look = (typeof looks)[number]['value'];

type Uses = Pick<PersonalSettings, 'money' | 'business' | 'style'>;
/** What there is to choose from: a space someone switched off has nothing to look at. */
export const looksFor = ({ money, business }: Uses, couple = true) => looks.filter((l) => (l.value !== 'money' || money) && (l.value !== 'business' || business))
  .map((l) => (l.value === 'us' && !couple ? { ...l, label: 'Goals', named: 'goals' } : l));
export const looksOn = (settings: Uses): Look[] => looksFor(settings).filter((l) => (settings.style.flow?.looks ? settings.style.flow.looks.includes(l.value) : !('quiet' in l))).map((l) => l.value);

/** Everything that was loaded. What someone didn't allow is never loaded, so it isn't here. */
export interface Seen {
  /** What someone asked Flow to remember. */
  memory?: FlowMemory[];
  home?: { tasks: Task[]; /** Ticked off lately. */ finished: Task[]; lists: ShoppingList[]; notes: HouseholdNote[]; events: HouseEvent[]; routine: RoutineItem[]; /** The reader's own: when they got up lately. */ mornings?: Morning[]; meals: Meal[]; fridge: FridgeItem[]; /** Started lately. */ busy: Activity[] };
  us?: { abouts: AboutMe[]; goals: Goal[]; checkIns: CheckIn[]; suggestions: Suggestion[] };
  money?: { items: MoneyItem[]; pots: Pot[]; businesses: Business[]; /** What was in the account. */ account?: Balance | null; /** House bills that housemates split. */ split?: SplitBill[]; };
  business?: { businesses: Business[]; me: string };
  kids?: { children: Child[]; jobs: KidJob[]; wishes: KidWish[]; wants: KidWant[]; balances: { child_id: string; points: number }[] };
  me?: { journal: JournalEntry[]; reflections: Reflection[]; notes: QuickNote[]; energy: EnergyDay | null };
}

const short = (text: string, most: number) => { const line = text.replace(/\s+/g, ' ').trim(); return line.length > most ? `${line.slice(0, most)}…` : line; };
/** A heading with lines below it, and how many were left out. */
const list = (title: string, lines: string[], most = 40) => (lines.length ? [`${title}:`, ...lines.slice(0, most).map((l) => `- ${l}`), ...(lines.length > most ? [`- and ${lines.length - most} more`] : [])] : [`${title}: none.`]);
const words = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(', ');

/** The app in words, as Flow gets it. `nameOf` gives "You" for the reader. */
export function describe(seen: Seen, who: { me: string; partner: string | null; page: string; clock: string; off: string[]; kind?: SpaceKind; /** The space that only a housemate is in. */ own?: string; /** The reader's sleep schedule. */ sleep?: Sleep; /** What the reader wrote about their partner. */ them?: PartnerNotes | null }, nameOf: (id: string) => string, now = today()): string {
  const person = (id: string | null) => (id ? `for ${nameOf(id) === 'You' ? who.me : nameOf(id)}` : '');
  const name = (id: string) => (nameOf(id) === 'You' ? who.me : nameOf(id));
  const [before, soon] = [addDays(now, -7), addDays(now, 120)];
  const couple = !who.kind || who.kind === 'couple';
  const only = (row: { relationship_id?: string; private_to?: string | null }) => (Boolean(row.private_to) || (Boolean(who.own) && row.relationship_id === who.own)) && 'only the reader sees it';
  const names = new Map([...refsOf(seen, now)].map(([ref, t]) => [t.row.id, `[${ref}] `]));
  const ref = (id: string) => names.get(id) ?? '';
  /** Something that repeats is there once, with the next time. */
  const planned = (events: HouseEvent[]) => events.flatMap((e) => {
    const next = e.repeats === 'once' ? (e.event_date <= soon && (e.end_date ?? e.event_date) >= before ? e.event_date : undefined) : paymentDates({ repeats: e.repeats, starts_on: e.event_date, ends_on: e.repeats_until }, now, soon)[0];
    return next ? [{ next, line: words(`${ref(e.id)}${next}${e.end_date && e.repeats === 'once' ? ` to ${e.end_date}` : ''}: ${short(e.title, 120)}`, e.repeats !== 'once' && `repeats ${e.repeats}`, eventTime(e), person(e.assigned_to), only(e), e.place && `at ${short(e.place, 100)}`) }] : [];
  }).sort((a, b) => a.next.localeCompare(b.next)).map((e) => e.line);
  const parts: string[] = [
    `Today: ${fromDay(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (${now}), ${who.clock}.`,
    `The reader is ${who.me}. ${who.kind === 'solo' ? 'They use the app on their own, without a partner in it.'
      : who.kind === 'housemates' ? `They share the household with a friend or housemate${who.partner ? `, ${who.partner}` : ', who hasn’t joined yet'}. The two are not a couple. What is marked “only the reader sees it” is not shared, and neither are money, goals, kids and the routine.`
      : who.partner ? `Their partner is ${who.partner}.` : `They have a partner${who.them?.name ? `, ${who.them.name}` : ''}, who isn’t in the app. The reader uses it alone, so nobody can answer a suggestion or a bridge.`}`,
    `They are on the page: ${who.page}.`,
    who.off.length ? `Flow may not look at: ${who.off.join('; ')}.` : '',
  ];
  const { home, us, money, business, kids, me } = seen;
  parts.push('', ...list(`What ${who.me} asked you to remember`, (seen.memory ?? []).map((m) => `${ref(m.id)}${m.body}`), 60));
  if (home) {
    const up = home.mornings?.find((m) => m.day === now);
    const later = up ? fromWaking(home.routine, [], now, toMinute(up.up)).filter((r) => home.routine.some((o) => o.id === r.id && o.starts !== r.starts)) : [];
    parts.push('', '== Household and calendar ==',
      ...home.busy.filter((a) => !a.ended_at).map((a) => `${name(a.person_id)} is busy right now with: ${short(a.title, 120)}, since ${clockOf(a.started_at)}.`),
      ...list('Open to-dos', home.tasks.map((t) => words(ref(t.id) + short(t.title, 150), person(t.assigned_to), only(t), t.due_on && `${t.let_go ? 'only on' : 'due'} ${t.due_on}`, isSerious(t) && 'trouble if it’s late', { red: 'urgent', orange: 'soon', green: '' }[urgencyNow(t, now)], t.event?.title && `before ${short(t.event.title, 80)}`)
        + (t.steps.length ? `. Tasks inside: ${inOrder(t.steps).slice(0, 15).map((s) => `${ref(s.id)}${short(s.title, 80)}${s.done_at ? ' (done)' : ''}`).join('; ')}` : ''))),
      ...list('Ticked off in the last two weeks', home.finished.map((t) => words(short(t.title, 100), t.completed_at?.slice(0, 10), t.outcome && `how it went: ${short(t.outcome, 120)}`)), 20),
      ...list('Events, from a week ago to four months ahead', planned(home.events), 60),
      ...list('Reminders', home.notes.filter((n) => n.kind === 'reminder' && !n.done_at).map((n) => words(ref(n.id) + short(n.title, 150), n.remind_on)), 20),
      ...home.lists.flatMap((l) => list(`To buy, on ${ref(l.id)}${short(l.name, 60)}`, l.shopping_items.filter((i) => !i.purchased_at).map((i) => words(ref(i.id) + short(i.name, 80), i.quantity)))),
      ...list('Routine', home.routine.map((r) => `${ref(r.id)}${r.any_time ? 'any time' : r.starts.slice(0, 5)} ${short(r.title, 80)}, ${r.month_day ? oftenLabel(r) : daysLabel(r.days)}${r.private_to ? ', only the reader sees it' : ''}`), 30),
      up ? `${who.me}’s day started at ${up.up.slice(0, 5)} today${later.length ? `, so today only: ${later.slice(0, 8).map((r) => `${short(r.title, 60)} at ${r.starts.slice(0, 5)}`).join(', ')}` : ''}.` : '',
      who.sleep ? `${who.me}’s sleep schedule: ${sleepParts.map((p) => `${p.label.toLowerCase()} from ${who.sleep![p.value].bed} to ${who.sleep![p.value].up}`).join(', ')}.` : '',
      ...list('Meals, from a week ago on', home.meals.filter((m) => m.day >= before).map((m) => words(`${ref(m.id)}${m.day} ${m.meal}: ${short(m.title, 100)}`, m.easy && 'easy', m.cook_id && `${nameOf(m.cook_id) === 'You' ? who.me : nameOf(m.cook_id)} cooks`, m.day >= now && m.ingredients.length > 0 && `needs ${short(m.ingredients.join('; '), 300)}${m.shopped ? ' (put on the shopping list)' : ''}`)), 60),
      ...list('In the fridge, freezer and cupboard', home.fridge.map((f) => `${short(f.name, 60)}, ${muchOf(f)}${f.staple ? ', always wanted' : ''}`), 100),
      ...list('Meals they have had before', mealKinds.flatMap((k) => known(home.meals, k.value).slice(0, k.value === 'dinner' ? 25 : 8).map((m) => words(short(m.title, 80), k.value, m.easy && 'easy'))), 50));
  }
  if (us) {
    const me = (id: string) => nameOf(id) === 'You';
    const live = us.suggestions.filter((s) => s.asks && isLive(ideaStage(s, me(s.asked_by) ? s.asked_by : '', now)));
    for (const a of us.abouts) {
      const lines = [a.birthday && `birthday: ${birthdayText(a.birthday)}`, ...aboutFields.map((f) => a[f.key] && `${f.flow}: ${short(a[f.key], 400)}`), a.breaks.length > 0 && `small things to enjoy: ${short(a.breaks.join(', '), 300)}`].filter((l): l is string => Boolean(l));
      if (lines.length) parts.push('', ...list(`Profile ${name(a.user_id)} wrote`, lines));
    }
    if (who.them) {
      const lines = [who.them.birthday && `birthday: ${birthdayText(who.them.birthday)}`, ...aboutFields.map((f) => who.them![f.key] && `${f.flow}: ${short(who.them![f.key], 400)}`)].filter((l): l is string => Boolean(l));
      if (lines.length) parts.push('', ...list(`${who.me}’s own notes about ${who.partner ?? (who.them.name || 'their partner')}, which the partner never sees`, lines));
    }
    parts.push('', couple ? '== Us ==' : '== Goals ==', !couple ? '' : us.checkIns[0] ? `Last check-in: ${us.checkIns[0].created_at.slice(0, 10)}.` : 'No check-ins yet.',
      ...list(couple ? 'Goals and agreements' : 'Their goals', us.goals.filter((g) => g.status === 'active').map((g) => `${words(`${g.kind}: ${short(g.title, 120)}`, g.target_on && `by ${g.target_on}`)}${g.goal_commitments.some((c) => !c.done_at) ? `. Still to do: ${g.goal_commitments.filter((c) => !c.done_at).map((c) => words(short(c.body, 120), person(c.assigned_to))).join('; ')}` : ''}`), 20),
      ...(!couple ? [] : list('Suggestions between them', live.map((s) => words(short(s.title, 120), s.day ?? 'any time', s.starts?.slice(0, 5), s.state === 'yes' ? 'both said yes' : `waiting for ${me(s.asked_by) ? who.partner : who.me} to answer`, ...s.suggestion_notes.slice(-2).map((n) => short(saidText(n, me(n.author_id) ? who.me : nameOf(n.author_id), now), 160)))), 15)));
  }
  if (money) {
    const overdue = toPay(money.items, now);
    const month = businessMoney(money.businesses, ...monthRange(now.slice(0, 7)));
    const { current, incoming, outgoing } = moneyNow(money.account ?? { balance: null, balance_on: null }, money.items, money.businesses, now);
    parts.push('', '== Money ==', `${current === null ? 'What is in the account isn’t filled in' : `In the account now, worked out: ${pounds(current)}`}. Still to come this month: ${pounds(incoming)} in, ${pounds(outgoing)} out.`, numbers({ items: money.items, pots: money.pots, business: month }, (id) => (nameOf(id) === 'You' ? who.me : nameOf(id)), now),
      ...list('To pay in the next two weeks', paymentsBetween(money.items.filter((i) => i.direction === 'out'), now, addDays(now, 14)).filter(({ item, day }) => !item.paid_until || day > item.paid_until).map(({ item, day }) => `${day}: ${short(item.title, 80)}${item.split ? ' (their part of a house bill)' : item.by_hand ? ' (has to be paid by hand)' : ''}, ${pounds(item.amount)}`), 25),
      ...(overdue.length ? list('Bills to pay by hand that were due by today and aren’t ticked off', overdue.map(({ item, day }) => `${day}: ${short(item.title, 80)}, ${pounds(item.amount)}`), 15) : []));
    if (money.split?.length) {
      const open = openDues(money.split, now);
      const mine = (d: Due) => nameOf(d.bill.paid_by ?? '') === 'You';
      const other = who.partner ?? 'their housemate';
      parts.push(...list(`House bills not paid back yet between ${who.me} and ${other}`, open.map((d) => `${d.day}: ${short(d.bill.title, 80)}, ${mine(d) ? `${other} owes ${who.me}` : `${who.me} owes ${other}`} ${pounds(d.due)}`), 20));
    }
  }
  if (business) {
    parts.push('', '== Businesses ==');
    for (const b of business.businesses) {
      const pot = taxPot(b.business_entries, b.tax_rate, now);
      const owed = sum(b.business_entries.filter((e) => e.direction === 'in' && !e.paid).map((e) => e.amount));
      parts.push(`${ref(b.id)}${b.name}, ${{ idea: 'an idea', building: 'being built', running: 'up and running', paused: 'paused' }[b.stage]}${b.owner_id ? `. Only ${b.owner_id === business.me ? who.me : who.partner ?? 'its owner'} can change it` : b.relationship_id && b.relationship_id !== who.own && who.kind !== 'solo' ? ', of both' : ''}. ${short(b.about, 300)}`,
        `This tax year: ${pounds(pot.income)} earned, ${pounds(pot.expenses)} of expenses to claim, ${pounds(pot.pot)} to have put aside for tax. ${owed ? `Still to be paid by others: ${pounds(owed)}.` : ''}`,
        b.business_pages.length ? `In its plan: ${b.business_pages.filter((p) => p.part).map((p) => `${p.part} (${short(p.body, 200)})`).join('; ') || 'nothing yet'}. Research kept: ${b.business_pages.filter((p) => !p.part).map((p) => short(p.title, 80)).join('; ') || 'none'}.` : '',
        ...list('To do', b.business_tasks.filter((t) => !t.completed_at).map((t) => words(ref(t.id) + short(t.title, 150), t.due_on && `due ${t.due_on}`, isSerious(t) && 'trouble if it’s late')), 25),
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
  home: { href: '/home', name: 'Home' }, day: { href: '/day', name: 'Today' }, routine: { href: '/routine', name: 'What repeats' }, household: { href: '/household', name: 'Household' },
  tasks: { href: '/household/tasks', name: 'To-do list' }, shopping: { href: '/household/shopping', name: 'Shopping' }, meals: { href: '/household/meals', name: 'Meals' }, calendar: { href: '/calendar', name: 'Calendar' }, us: { href: '/us', name: 'Us' },
  suggestions: { href: '/us/suggestions', name: 'Suggestions' }, talk: { href: '/us/talk', name: 'A time to talk' }, bridge: { href: '/us/bridges', name: 'Bridge' }, help: { href: '/us/help', name: 'Get help' }, check_ins: { href: '/us/check-ins', name: 'Check-ins' },
  goals: { href: '/us/goals', name: 'Goals' }, profiles: { href: '/us/profiles', name: 'Profiles' }, money: { href: '/money', name: 'Money' }, papers: { href: '/papers', name: 'Family papers' },
  me: { href: '/me', name: 'Me' }, journal: { href: '/me/journal', name: 'Journal' }, reflections: { href: '/me/reflections', name: 'Reflections' }, insights: { href: '/me/insights', name: 'Insights' },
  business: { href: '/business', name: 'Business' }, business_calendar: { href: '/business/calendar', name: 'Business calendar' }, tax: { href: '/tax', name: 'Tax pot' }, clock: { href: '/clock', name: 'Clock' }, games: { href: '/games', name: 'Games' },
  reminders: { href: '/reminders', name: 'Reminders' }, notes: { href: '/notes', name: 'Quick notes' }, locked_notes: { href: '/locked', name: 'Locked notes' }, wallet: { href: '/wallet', name: 'Wallet' }, kids: { href: '/kids', name: 'Kids' },
  look: { href: '/look', name: 'Make it yours' }, settings: { href: '/account', name: 'Settings' },
};
/** What the page at this address is called: the most exact one that fits. */
export const pageAt = (path: string) => Object.values(pagesOf).filter((p) => path === p.href || path.startsWith(`${p.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.name ?? 'Home';
/** Where an answer leads, unless they are there already or don't use it. */
export function leadsTo(open: FlowPage | null, path: string, { money, business }: Uses, couple = true, /** Whether a partner is in the app. */ both = true) {
  const page = open ? pagesOf[open] : undefined;
  if (!couple && ['us', 'suggestions', 'talk', 'bridge', 'check_ins', 'profiles'].includes(open!)) return null;
  if (!both && (open === 'suggestions' || open === 'talk')) return null;
  if (!page || page.href === path || (open === 'money' && !money) || (!business && ['business', 'business_calendar', 'tax'].includes(open!))) return null;
  return page;
}

export type Said = { from: 'me'; text: string } | { from: 'flow'; answer: FlowAnswer; steps: Step[]; /** How many couldn't be made sense of. */ lost: number; at?: string; /** The answer came while they were gone, so nothing was done by itself. */ away?: boolean };
const did = { add: 'added', change: 'changed', done: 'ticked off', remove: 'deleted' } as const;
/** What was really done, in words. */
export const doneWords = (steps: Step[]) => steps.filter((s) => s.state === 'done').map((s) => `${s.title}: ${did[s.does]}`);
/** The talk so far, as Flow gets it back. */
export const spoken = (turns: Said[]) => turns.slice(-30).map((t) => (t.from === 'me' ? t : {
  from: t.from,
  text: [t.answer.reply,
    ...t.steps.map((s) => `(${kindNames[s.kind]} "${s.title}": ${s.state === 'done' ? `${did[s.does]}, as the app says` : s.state === 'failed' ? 'this went wrong and did not happen' : 'offered or undone, so not in the app'}.)`),
    t.lost ? `(${t.lost} of what you wanted to do could not be done.)` : ''].filter(Boolean).join(' ').slice(0, 4000),
}));
