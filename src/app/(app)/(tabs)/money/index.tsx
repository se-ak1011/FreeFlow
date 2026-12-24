import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AccountButton, Avatar } from '@/components/account-button';
import { BoardCard, Few, Hint, Item } from '@/components/board';
import { Segments } from '@/components/forms';
import { useLayout } from '@/components/layout';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Card, Icon, IconButton, Progress, Screen, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useMoney, usePots, useSteps, useWishes } from '@/features/dashboard/data';
import type { MoneyDraft } from '@/features/money/api';
import { inCategories, outCategories, repeatOptions, yearlyCost } from '@/features/money/content';
import { MoneySheet, newMoney } from '@/features/money/money-sheet';
import { ChildrenCard, EnoughCard, EstateCard, IdeasCard, OutlookCard, PotsCard, StartCard, StepsCard, TargetsCard } from '@/features/money/plan-cards';
import { WishCard } from '@/features/money/wish-card';
import { monthRange, paymentDates, paymentsBetween } from '@/features/money/schedule';
import { addMonths, dayLabel, monthLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { pounds, sum } from '@/lib/money';
import type { MoneyItem } from '@/lib/types';
import { space } from '@/theme';

const times = [{ value: 'present', label: 'Present' }, { value: 'future', label: 'Future' }, { value: 'generations', label: 'Generational' }] as const;

export default function Money() {
  const [time, setTime] = useState<(typeof times)[number]['value']>('present');
  const { partner } = useCouple();
  const all = useMoney();
  const pots = usePots();
  const steps = useSteps();
  const wishes = useWishes();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [editing, setEditing] = useState<MoneyDraft | null>(null);
  const items = all.data ?? [];
  const now = today();
  const thisMonth = month === now.slice(0, 7);
  const [from, to] = monthRange(month);
  const payments = paymentsBetween(items, from, to);
  const total = (some: typeof payments) => sum(some.map((p) => p.item.amount));
  const incoming = total(payments.filter((p) => p.item.direction === 'in'));
  const outgoing = total(payments.filter((p) => p.item.direction === 'out'));
  const toCome = total(payments.filter((p) => p.item.direction === 'out' && p.day >= now));

  // What belongs to this month: anything paid in it, and whatever is running but not due, like a yearly bill.
  const running = items.filter((i) => paymentDates(i, from, to).length || (i.repeats !== 'once' && i.starts_on <= to && (!i.ends_on || i.ends_on >= from)));
  const upcoming = items.filter((i) => i.starts_on > to);
  const listed = [...running, ...upcoming];
  const income = listed.filter((i) => i.direction === 'in');
  const subscriptionYear = sum(listed.filter((i) => i.direction === 'out' && i.category === 'subscription' && !i.ends_on).map(yearlyCost));

  const byCategory = outCategories
    .map((c) => ({ ...c, items: listed.filter((i) => i.direction === 'out' && i.category === c.value), spent: total(payments.filter((p) => p.item.direction === 'out' && p.item.category === c.value)) }))
    .filter((c) => c.items.length).sort((a, b) => b.spent - a.spent);

  const line = (item: MoneyItem) => (
    <Item key={item.id} title={item.title} onPress={() => setEditing(item)}
      detail={`${pounds(item.amount)} ${repeatOptions.find((r) => r.value === item.repeats)!.short}${item.repeats === 'once' ? `, ${dayLabel(item.starts_on)}` : item.starts_on > to ? `, from ${dayLabel(item.starts_on)}` : item.ends_on ? `, until ${dayLabel(item.ends_on)}` : ''}`}
      end={item.paid_by ? <Avatar id={item.paid_by} size={22} /> : null} />
  );

  const present = useLayout('money', {
    month: { title: 'This month', icon: 'credit-card', full: true, node: (
      <Card style={{ padding: space.m }}>
        <View style={styles.month}>
          <IconButton name="chevron-left" label="Previous month" onPress={() => setMonth(addMonths(month, -1))} />
          <T kind="heading" size={19} style={{ flex: 1, textAlign: 'center' }}>{monthLabel(month)}</T>
          <IconButton name="chevron-right" label="Next month" onPress={() => setMonth(addMonths(month, 1))} />
        </View>
        <View style={styles.totals}>
          <Total label="Coming in" amount={incoming} />
          <Total label="Going out" amount={outgoing} />
          <Total label={incoming >= outgoing ? 'Left over' : 'Short'} amount={incoming - outgoing} warn={incoming < outgoing} />
        </View>
        {incoming ? <Progress done={outgoing} total={incoming} tone="violet" label={`${Math.round((outgoing / incoming) * 100)}% of what comes in goes out`} /> : null}
        <T kind="small" style={{ textAlign: 'center' }}>
          {!items.length ? 'Add what comes in and goes out below, and this adds it up for you.'
            : thisMonth ? (toCome ? `${pounds(toCome)} still has to go out this month.` : 'Everything for this month has gone out.')
            : `Planned for ${monthLabel(month)}.`}
        </T>
      </Card>
    ) },
    wishes: { title: 'Wish list', icon: 'gift', full: true, node: <WishCard on="present" /> },
    where: { title: 'Where it goes', icon: 'pie-chart', full: true, node: (
      <BoardCard title="Where it goes" icon="pie-chart" tone="violet" addLabel="New bill or cost" onAdd={() => setEditing(newMoney('out', 'subscription'))}>
        {byCategory.map((c) => <Category key={c.value} name={c.label} spent={c.spent} most={byCategory[0].spent} count={c.items.length}
          note={c.value === 'subscription' && subscriptionYear ? `${pounds(sum([subscriptionYear / 12]))} a month, ${pounds(Math.round(subscriptionYear))} a year` : undefined}>{c.items.map(line)}</Category>)}
        {byCategory.length ? null : <Hint>Rent, bills, subscriptions, a one-off repair. Tap + to add the first.</Hint>}
      </BoardCard>
    ) },
    income: { title: 'Coming in', icon: 'arrow-down-left', full: true, node: (
      <BoardCard title="Coming in" icon="arrow-down-left" tone="periwinkle" addLabel="New income" onAdd={() => setEditing(newMoney('in', inCategories[0].value))}>
        <Few items={income} max={6}>{line}</Few>
        {income.length ? null : <Hint>Salaries and anything else you receive.</Hint>}
      </BoardCard>
    ) },
    pots: { title: 'What we have', icon: 'archive', full: true, node: <PotsCard /> },
  });
  const future = useLayout('future', {
    wishes: { title: 'Wish list', icon: 'gift', full: true, node: <WishCard on="future" /> },
    outlook: { title: 'Where we’re heading', icon: 'trending-up', full: true, node: <OutlookCard /> },
    targets: { title: 'Savings targets', icon: 'target', full: true, node: <TargetsCard /> },
    enough: { title: 'Enough to live on', icon: 'sun', full: true, node: <EnoughCard /> },
    ideas: { title: 'Worth a look', icon: 'compass', full: true, node: <IdeasCard /> },
  });
  const generations = useLayout('generations', {
    wishes: { title: 'Wish list', icon: 'gift', full: true, node: <WishCard on="generations" /> },
    children: { title: 'For the children', icon: 'gift', full: true, node: <ChildrenCard /> },
    estate: { title: 'What we’d pass on', icon: 'home', full: true, node: <EstateCard /> },
    steps: { title: 'To arrange together', icon: 'check-square', full: true, node: <StepsCard /> },
  });
  const { arrange, page } = { present, future, generations }[time];

  return (
    <>
      <Screen root title="Money" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} action={<>{arrange}<AccountButton /></>} loads={[all, pots, steps, wishes]}>
        <Segments name="Which money" options={times} value={time} onChange={setTime} />
        {time !== 'present' && pots.data && !pots.data.length ? <StartCard onStart={() => setTime('present')} /> : null}
        {page}
      </Screen>
      {editing ? <MoneySheet initial={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

/** What goes to one thing, with everything in it folded away underneath. */
function Category({ name, spent, most, count, note, children }: { name: string; spent: number; most: number; count: number; note?: string; children: ReactNode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Press accessibilityRole="button" accessibilityLabel={`${name}: ${pounds(spent)}, ${count} ${count === 1 ? 'item' : 'items'}`} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => { tick(); setOpen(!open); }} style={{ paddingVertical: 5, gap: 5 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T kind="small" color={colors.ink} style={{ flex: 1 }}>{name}</T>
          <T kind="small" strong color={colors.ink}>{pounds(spent)}</T>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={15} color={colors.muted} />
        </View>
        <Progress done={spent} total={most} tone="violet" label={`${name}: ${pounds(spent)}`} />
      </Press>
      {open ? <View style={{ paddingLeft: space.s }}>{note ? <T kind="small" size={12.5}>{note}</T> : null}{children}</View> : null}
    </View>
  );
}

function Total({ label, amount, warn }: { label: string; amount: number; warn?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.total} accessible accessibilityLabel={`${label}: ${pounds(amount)}`}>
      <T kind="small" size={13}>{label}</T>
      <T kind="label" size={17} color={warn ? colors.danger : undefined}>{pounds(amount)}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  month: { flexDirection: 'row', alignItems: 'center', marginTop: -space.s },
  // The amounts go over two rows when the text is too large for three next to each other.
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  total: { flexGrow: 1, minWidth: '28%', alignItems: 'center' },
});
