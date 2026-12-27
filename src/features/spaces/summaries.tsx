import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { UrgencyDot } from '@/components/badge';
import { Skull } from '@/components/skull';
import { useColors } from '@/components/look';
import { useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { onDay } from '@/features/calendar/entries';
import { useCalendar } from '@/features/calendar/use-calendar';
import { activeOnes, businessEntries } from '@/features/business/calendar';
import { taxPot } from '@/features/business/tax';
import { openTodos } from '@/features/business/todos';
import { businessMoney } from '@/features/business/household';
import { useBusinesses, useBusinessMoney, useCheckIns, useGoals, useLists, useMoney, useOpenTasks, useReflections, useSubmissions, useSuggestions } from '@/features/dashboard/data';
import { useToday } from '@/features/energy/api';
import { levels } from '@/features/energy/plan';
import { byUrgency, timed, urgencyNow } from '@/features/home/limits';
import { useChildren, useKidsWaiting } from '@/features/kids/api';
import { moods } from '@/features/me/content';
import { monthRange, paymentsBetween } from '@/features/money/schedule';
import { ideaStage } from '@/features/us/ideas';
import { checkInStatus } from '@/features/us/status';
import { addDays, dayLabel, stampLabel, today } from '@/lib/dates';
import { pounds, sum } from '@/lib/money';
import type { Area, Urgency } from '@/theme';

export type SpaceId = Exclude<Area, 'home'>;
/** What is going on in a space: one line, a few more for a note, and a tiny drawing. */
export interface Summary { detail: string; lines: { text: string; dot?: Urgency }[]; mini: ReactNode }

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

export function useSummaries(): Record<SpaceId, Summary> {
  const { me, partner, partnerName, relationship, settings } = useCouple();
  const { accents } = useLook();
  const now = today();

  const tasks = (useOpenTasks().data ?? []).map((t) => ({ title: t.title, due: t.due_on, urgency: urgencyNow(timed(t)), theirs: Boolean(t.assigned_to) && t.assigned_to !== me.id })).sort(byUrgency);
  const toBuy = (useLists().data ?? []).flatMap((l) => l.shopping_items).filter((i) => !i.purchased_at).length;
  // If something of yours can't wait, that comes before what your partner does.
  const first = tasks.find((t) => t.urgency === 'red' && !t.theirs) ?? tasks[0];
  const when = (due: string | null) => (!due ? '' : due < now ? ' is overdue' : due === now ? ' is due today' : due === addDays(now, 1) ? ' is due tomorrow' : '');

  const { between } = useCalendar();
  const week = Array.from({ length: 7 }, (_, i) => addDays(now, i));
  const entries = between(week[0], week[6]);
  const colorOf = (e: (typeof entries)[number]) => (e.source.kind === 'event' && !e.tag ? accents.calendar.strong : e.color);
  const say = (e: (typeof entries)[number]) => `${e.from <= now ? 'Today' : dayLabel(e.from)}: ${e.title}${e.time ? `, ${e.time.slice(0, 5)}` : ''}`;

  const status = checkInStatus(useCheckIns().data ?? [], useSubmissions().data ?? [], me.id, partnerName, relationship?.check_in_every_days ?? 14);
  const asked = (useSuggestions().data ?? []).filter((s) => ideaStage(s, me.id) === 'answer').map((s) => `${partnerName} suggests: ${s.title}`);
  const goals = (useGoals().data ?? []).filter((g) => g.status === 'active');

  const kids = (useChildren().data ?? []).map((c) => c.name).join(' and ');
  const waiting = useKidsWaiting().count;

  const payments = paymentsBetween(useMoney().data ?? [], ...monthRange(now.slice(0, 7)));
  const total = (direction: 'in' | 'out') => sum(payments.filter((p) => p.item.direction === direction).map((p) => p.item.amount));
  const work = businessMoney(useBusinessMoney(), ...monthRange(now.slice(0, 7)));
  const [incoming, outgoing] = [sum([total('in'), work.incoming]), sum([total('out'), work.outgoing])];
  const left = sum([incoming, -outgoing]);
  const next = payments.find((p) => p.item.direction === 'out' && p.day >= now);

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

  return {
    household: {
      detail: first ? (when(first.due) ? first.title + when(first.due) : `${count(tasks.length, 'thing')} to do`) : toBuy ? `${toBuy} to buy` : 'Nothing to do',
      lines: [...tasks.slice(0, 3).map((t) => ({ text: t.title, dot: t.urgency })), ...(toBuy ? [{ text: `${toBuy} to buy` }] : [])],
      mini: <Dots of={tasks} />,
    },
    calendar: {
      detail: entries[0] ? say(entries[0]) : 'Nothing planned this week',
      lines: entries.slice(0, 3).map((e) => ({ text: say(e) })),
      mini: <View style={styles.week} aria-hidden>{week.map((d) => <Bar key={d} colors={[...new Set(onDay(entries, d).map(colorOf))].slice(0, 3)} />)}</View>,
    },
    us: {
      detail: asked[0] ?? status.title,
      lines: [...asked.slice(0, 2).map((text) => ({ text })), { text: status.title }, ...goals.slice(0, 2).map((g) => ({ text: g.title }))],
      mini: partner ? <View style={{ flexDirection: 'row' }} aria-hidden><Avatar id={me.id} size={24} /><View style={{ marginLeft: -7 }}><Avatar id={partner.id} size={24} /></View></View> : null,
    },
    kids: {
      detail: waiting ? `${count(waiting, 'thing')} waiting for you` : kids,
      lines: [{ text: kids }, ...(waiting ? [{ text: `${count(waiting, 'thing')} waiting for you` }] : [])],
      mini: null,
    },
    money: {
      detail: !incoming && !outgoing ? 'What comes in and goes out' : left < 0 ? `${pounds(-left)} short this month` : `${pounds(left)} left this month`,
      lines: incoming || outgoing ? [{ text: left < 0 ? `${pounds(-left)} short this month` : `${pounds(left)} left this month` }, ...(next ? [{ text: `${next.item.title}, ${dayLabel(next.day)}` }] : [])] : [],
      mini: incoming ? <Meter part={outgoing / incoming} color={accents.money.strong} /> : null,
    },
    me: {
      detail: energy ? `${energy.label} energy today` : mood && felt ? `${mood.label}, ${stampLabel(felt.created_at).toLowerCase()}` : 'How do you feel?',
      lines: [...(energy ? [{ text: `${energy.label} energy today` }] : []), { text: mood && felt ? `${mood.label}, ${stampLabel(felt.created_at).toLowerCase()}` : 'How do you feel?' }],
      mini: <Skull mood={felt?.mood ?? 3} size={27} color={accents.me.strong} behind={accents.me.soft} />,
    },
    business: {
      detail: !businesses.length ? 'A place for your ideas' : [open[0] ? (when(open[0].due) ? open[0].title + when(open[0].due) : planned[0] ? say(planned[0]) : count(open.length, 'to-do')) : planned[0] ? say(planned[0]) : 'Nothing to do', owed ? `${pounds(owed)} owed` : ''].filter(Boolean).join(', '),
      lines: [...open.slice(0, 3).map((t) => ({ text: t.title, dot: t.urgency })), ...planned.slice(0, 1).map((e) => ({ text: say(e) })), ...(owed ? [{ text: `${pounds(owed)} to come in` }] : [])],
      mini: <Dots of={open} />,
    },
    tax: {
      detail: review ? `${count(review, 'receipt')} to check` : `${pounds(sum(pots.map((p) => p.pot)))} to put aside`,
      lines: [{ text: `${pounds(sum(pots.map((p) => p.pot)))} to put aside` }, ...(review ? [{ text: `${count(review, 'receipt')} to check` }] : [])],
      mini: null,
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

function Meter({ part, color }: { part: number; color: string }) {
  return (
    <View aria-hidden style={{ width: 54, height: 9, borderRadius: 5, overflow: 'hidden', backgroundColor: useColors().line }}>
      <View style={{ width: `${Math.round(Math.min(1, Math.max(0, part)) * 100)}%`, height: 9, borderRadius: 5, backgroundColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 4 },
  week: { flexDirection: 'row', gap: 3 },
  bar: { width: 8, height: 18, borderRadius: 3, overflow: 'hidden' },
});
