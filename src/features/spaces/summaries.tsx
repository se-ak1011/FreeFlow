import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { UrgencyDot } from '@/components/badge';
import { Skull } from '@/components/skull';
import { useColors } from '@/components/look';
import { useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { onDay } from '@/features/calendar/entries';
import { aheadFirst } from '@/features/calendar/picture';
import { useCalendar } from '@/features/calendar/use-calendar';
import { activeOnes, businessEntries } from '@/features/business/calendar';
import { taxPot } from '@/features/business/tax';
import { openTodos } from '@/features/business/todos';
import { useBusinesses, useCheckIns, useGoals, useLists, useOpenTasks, useReflections, useSubmissions } from '@/features/dashboard/data';
import { useToday } from '@/features/energy/api';
import { levels } from '@/features/energy/plan';
import { byUrgency, urgencyNow } from '@/features/home/limits';
import { useChildren, useKidBalances, useKidsWaiting, useKidWishes } from '@/features/kids/api';
import { useOnline } from '@/features/kids/watching';
import { moods } from '@/features/me/content';
import { usePounds, useMoneyOpen } from '@/features/locked/money';
import { useMoneyNow, useNextBills } from '@/features/money/current';
import { checkInStatus } from '@/features/us/status';
import { addDays, dayLabel, stampLabel, today, timeNow } from '@/lib/dates';
import { sum } from '@/lib/money';
import { Around, Battery, Days, Face, Jar, Sign, Star } from './minis';
import { type Area, type Urgency } from '@/theme';

export type SpaceId = Exclude<Area, 'home'>;
/** What is going on in a space: one line, a few more for a note, and a tiny drawing. */
export interface Summary { detail: string; lines: { text: string; dot?: Urgency }[]; mini?: ReactNode; /** For its tile on Home: a word or two. */ short?: string; /** For its cell around the rings. */ draw?: ReactNode }

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

export function useSummaries(): Record<SpaceId, Summary> {
  const { me, partner, partnerName, relationship, settings } = useCouple();
  const { accents } = useLook();
  const now = today();
  // Nobody sees amounts over someone's shoulder.
  const [can, pounds] = [useMoneyOpen(), usePounds()];

  const tasks = (useOpenTasks().data ?? []).map((t) => ({ title: t.title, due: t.due_on, urgency: urgencyNow(t), theirs: Boolean(t.assigned_to) && t.assigned_to !== me.id })).sort(byUrgency);
  const toBuy = (useLists().data ?? []).flatMap((l) => l.shopping_items).filter((i) => !i.purchased_at).length;
  // If something of yours can't wait, that comes before what your partner does.
  const first = tasks.find((t) => t.urgency === 'red' && !t.theirs) ?? tasks[0];
  const when = (due: string | null) => (!due ? '' : due < now ? ' is overdue' : due === now ? ' is due today' : due === addDays(now, 1) ? ' is due tomorrow' : '');

  const { between } = useCalendar();
  const week = Array.from({ length: 7 }, (_, i) => addDays(now, i));
  // What is over today comes last.
  const entries = aheadFirst(between(week[0], week[6]), now, now, timeNow());
  const colorOf = (e: (typeof entries)[number]) => (e.source.kind === 'event' && !e.tag ? accents.calendar.strong : e.color);
  const say = (e: (typeof entries)[number]) => `${e.from <= now ? 'Today' : dayLabel(e.from)}: ${e.title}${e.time ? `, ${e.time.slice(0, 5)}` : ''}`;

  const status = checkInStatus(useCheckIns().data ?? [], useSubmissions().data ?? [], me.id, partnerName, relationship?.check_in_every_days ?? 14);
  const goals = (useGoals().data ?? []).filter((g) => g.status === 'active');

  const children = useChildren().data ?? [];
  const online = useOnline(children.map((c) => c.id));
  const here = children.filter((c) => online.includes(c.id)).map((c) => c.name).join(' and ');
  const kids = children.map((c) => c.name).join(' and ');
  const waiting = useKidsWaiting().count;


  const [balances, wishes] = [useKidBalances().data ?? [], useKidWishes().data ?? []];
  // The one who is closest to something they save for.
  const near = Math.max(0, ...wishes.filter((w) => w.cost && !w.got_at).map((w) => (balances.find((b) => b.child_id === w.child_id)?.points ?? 0) / w.cost!));

  const { current, incoming, outgoing } = useMoneyNow();
  const next = useNextBills()[0];
  const moneyLine = [current === null || !can ? '' : `${pounds(current)} now`, next ? `${next.item.title} ${dayLabel(next.day)}` : ''].filter(Boolean).join(', ');

  const felt = (useReflections().data ?? []).find((r) => r.mood);
  const day = useToday();
  const energy = settings.energy ? levels.find((l) => l.value === day?.level) : undefined;
  const mood = moods.find((m) => m.value === felt?.mood);

  const businesses = useBusinesses().data ?? [];
  const open = openTodos(businesses);
  const planned = businessEntries(businesses, activeOnes(businesses), week[0], week[6]).filter((e) => e.source.kind === 'event');
  const owed = sum(businesses.flatMap((b) => b.business_entries).filter((e) => e.direction === 'in' && !e.paid).map((e) => e.amount));
  const pots = businesses.map((b) => taxPot(b.business_entries, b.tax_rate));
  const review = sum(pots.map((p) => p.toReview));

  const onToday = onDay(entries, now).length;

  return {
    household: {
      detail: first ? (when(first.due) ? first.title + when(first.due) : `${count(tasks.length, 'thing')} to do`) : toBuy ? `${toBuy} to buy` : 'Nothing to do',
      lines: [...tasks.slice(0, 3).map((t) => ({ text: t.title, dot: t.urgency })), ...(toBuy ? [{ text: `${toBuy} to buy` }] : [])],
      mini: <Dots of={tasks} />,
      short: tasks.length ? `${tasks.length} to do` : toBuy ? `${toBuy} to buy` : 'All done',
      draw: <Around of={tasks} />,
    },
    calendar: {
      detail: entries[0] ? say(entries[0]) : 'Nothing planned this week',
      lines: entries.slice(0, 3).map((e) => ({ text: say(e) })),
      mini: <View style={styles.week} aria-hidden>{week.map((d) => <Bar key={d} colors={[...new Set(onDay(entries, d).map(colorOf))].slice(0, 3)} />)}</View>,
      short: onToday ? `${onToday} today` : entries[0] ? dayLabel(entries[0].from) : 'Free week',
      draw: <Days of={week.map((d) => onDay(entries, d).length)} />,
    },
    us: {
      detail: partner ? status.title : goals[0]?.title ?? 'Ideas, goals and a hard talk',
      lines: [...(partner ? [{ text: status.title }] : []), ...goals.slice(0, 2).map((g) => ({ text: g.title }))],
      mini: partner ? <View style={{ flexDirection: 'row' }} aria-hidden><Avatar id={me.id} size={24} /><View style={{ marginLeft: -7 }}><Avatar id={partner.id} size={24} /></View></View> : null,
      short: !partner ? (goals.length ? count(goals.length, 'goal') : 'Ideas') : status.due ? 'Check-in' : { 'Your check-in is open': 'Your turn', 'Your answers are in': 'Waiting' }[status.title] ?? 'Up to date',
      draw: partner ? <View style={{ flexDirection: 'row', marginVertical: 5 }} aria-hidden><Avatar id={me.id} size={32} /><View style={{ marginLeft: -11 }}><Avatar id={partner.id} size={32} /></View></View> : <Sign name="heart" />,
    },
    kids: {
      detail: [here ? `${here} ${here.includes(' and ') ? 'are' : 'is'} online` : '', waiting ? `${count(waiting, 'request')} waiting for you` : ''].filter(Boolean).join(', ') || kids,
      lines: [{ text: here ? `${here} online` : kids }, ...(waiting ? [{ text: `${count(waiting, 'request')} waiting for you` }] : [])],
      mini: null,
      short: waiting ? count(waiting, 'request') : here ? 'Online' : kids,
      draw: <Star share={near} />,
    },
    money: {
      detail: moneyLine || (can ? 'Current, incoming and outgoing' : 'Locked'),
      lines: moneyLine ? [{ text: moneyLine }] : [],
      mini: null,
      short: !can ? 'Locked' : current === null ? 'Fill it in' : pounds(Math.round(current)),
      draw: !can ? <Sign name="lock" /> : <Jar now={current} bills={outgoing} full={Math.max((current ?? 0) + incoming, outgoing)} />,
    },
    me: {
      detail: energy ? `${energy.label} energy today` : mood && felt ? `${mood.label}, ${stampLabel(felt.created_at).toLowerCase()}` : 'How do you feel?',
      lines: [...(energy ? [{ text: `${energy.label} energy today` }] : []), { text: mood && felt ? `${mood.label}, ${stampLabel(felt.created_at).toLowerCase()}` : 'How do you feel?' }],
      mini: <Skull mood={felt?.mood ?? 3} size={27} color={accents.me.strong} behind={accents.me.soft} />,
      short: energy ? energy.label : mood?.label ?? 'How are you?',
      draw: energy ? <Battery level={energy.value} /> : <Face mood={felt?.mood ?? 3} behind={accents.me.cell.fill} />,
    },
    business: {
      detail: !businesses.length ? 'A place for your ideas' : [open[0] ? (when(open[0].due) ? open[0].title + when(open[0].due) : planned[0] ? say(planned[0]) : count(open.length, 'to-do')) : planned[0] ? say(planned[0]) : 'Nothing to do', owed && can ? `${pounds(owed)} owed` : '', review ? `${count(review, 'receipt')} to check` : ''].filter(Boolean).join(', '),
      lines: [...open.slice(0, 3).map((t) => ({ text: t.title, dot: t.urgency })), ...planned.slice(0, 1).map((e) => ({ text: say(e) })), ...(owed && can ? [{ text: `${pounds(owed)} to come in` }] : []), ...(review ? [{ text: `${count(review, 'receipt')} to check` }] : [])],
      mini: <Dots of={open} />,
      short: open.length ? `${open.length} to do` : businesses.length ? 'All done' : 'Your ideas',
      draw: businesses.length ? <Around of={open} /> : <Sign name="briefcase" />,
    },
    tax: {
      detail: review ? `${count(review, 'receipt')} to check` : can ? `${pounds(sum(pots.map((p) => p.pot)))} to put aside` : 'Locked',
      lines: [...(can ? [{ text: `${pounds(sum(pots.map((p) => p.pot)))} to put aside` }] : []), ...(review ? [{ text: `${count(review, 'receipt')} to check` }] : [])],
      mini: null,
      short: review ? `${review} to check` : !can ? 'Locked' : pounds(Math.round(sum(pots.map((p) => p.pot)))),
      draw: <Sign name="percent" />,
    },
  };
}

/** One for each thing to do, the most urgent first. */
function Dots({ of }: { of: { urgency: Urgency }[] }) {
  return of.length ? <View style={styles.dots}>{of.slice(0, 5).map((t, i) => <UrgencyDot key={i} value={t.urgency} size={12} />)}</View> : null;
}

/** A day, in the colours of what is on it. */
function Bar({ colors }: { colors: string[] }) {
  const { line } = useColors();
  return <View style={styles.bar}>{(colors.length ? colors : [line]).map((c) => <View key={c} style={{ flex: 1, backgroundColor: c }} />)}</View>;
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 4 },
  week: { flexDirection: 'row', gap: 3 },
  bar: { width: 8, height: 18, borderRadius: 3, overflow: 'hidden' },
});
