import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AccountButton, Avatar } from '@/components/account-button';
import { BoardCard, Few, Hint, Item } from '@/components/board';
import { useLayout } from '@/components/layout';
import { Card, IconButton, Progress, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useMoney } from '@/features/dashboard/data';
import type { MoneyDraft } from '@/features/money/api';
import { inCategories, outCategories, repeatOptions, yearlyCost } from '@/features/money/content';
import { MoneySheet, newMoney } from '@/features/money/money-sheet';
import { monthRange, paymentDates, paymentsBetween } from '@/features/money/schedule';
import { addDays, addMonths, dayLabel, monthLabel, today } from '@/lib/dates';
import { pounds, sum } from '@/lib/money';
import type { MoneyItem } from '@/lib/types';
import { colors, space } from '@/theme';

export default function Money() {
  const { partner } = useCouple();
  const all = useMoney();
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
  const next = paymentsBetween(items, now, addDays(now, 14));

  // What belongs to this month: anything paid in it, and whatever is running but not due, like a yearly bill.
  const running = items.filter((i) => paymentDates(i, from, to).length || (i.repeats !== 'once' && i.starts_on <= to && (!i.ends_on || i.ends_on >= from)));
  const upcoming = items.filter((i) => i.starts_on > to);
  const listed = [...running, ...upcoming];
  const subscriptions = listed.filter((i) => i.direction === 'out' && i.category === 'subscription');
  const costs = listed.filter((i) => i.direction === 'out' && i.category !== 'subscription');
  const income = listed.filter((i) => i.direction === 'in');
  const subscriptionYear = sum(subscriptions.filter((i) => !i.ends_on).map(yearlyCost));

  const byCategory = outCategories
    .map((c) => ({ ...c, spent: total(payments.filter((p) => p.item.direction === 'out' && p.item.category === c.value)) }))
    .filter((c) => c.spent).sort((a, b) => b.spent - a.spent);

  const line = (item: MoneyItem) => (
    <Item key={item.id} title={item.title} onPress={() => setEditing(item)}
      detail={`${pounds(item.amount)} ${repeatOptions.find((r) => r.value === item.repeats)!.short}${item.repeats === 'once' ? `, ${dayLabel(item.starts_on)}` : item.starts_on > to ? `, from ${dayLabel(item.starts_on)}` : item.ends_on ? `, until ${dayLabel(item.ends_on)}` : ''}`}
      end={item.paid_by ? <Avatar id={item.paid_by} size={22} /> : null} />
  );

  const { arrange, page } = useLayout('money', {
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
    subscriptions: { title: 'Subscriptions', icon: 'repeat', node: (
      <BoardCard title="Subscriptions" icon="repeat" tone="violet" addLabel="New subscription" onAdd={() => setEditing(newMoney('out', 'subscription'))}>
        {subscriptionYear ? <T kind="small" size={13} strong color={colors.ink}>{pounds(sum([subscriptionYear / 12]))} a month, {pounds(Math.round(subscriptionYear))} a year</T> : null}
        <Few items={subscriptions} max={6}>{line}</Few>
        {subscriptions.length ? null : <Hint>Netflix, Spotify, the gym…</Hint>}
      </BoardCard>
    ) },
    bills: { title: 'Bills and costs', icon: 'home', node: (
      <BoardCard title="Bills and costs" icon="home" tone="lilac" addLabel="New bill or cost" onAdd={() => setEditing(newMoney('out', 'bills'))}>
        <Few items={costs} max={6}>{line}</Few>
        {costs.length ? null : <Hint>Rent, energy, insurance, a one-off repair.</Hint>}
      </BoardCard>
    ) },
    income: { title: 'Coming in', icon: 'arrow-down-left', node: (
      <BoardCard title="Coming in" icon="arrow-down-left" tone="periwinkle" addLabel="New income" onAdd={() => setEditing(newMoney('in', inCategories[0].value))}>
        <Few items={income} max={6}>{line}</Few>
        {income.length ? null : <Hint>Salaries and anything else you receive.</Hint>}
      </BoardCard>
    ) },
    next: { title: 'Next two weeks', icon: 'calendar', node: (
      <BoardCard title="Next two weeks" icon="calendar" tone="indigo">
        <Few items={next} max={6}>
          {({ item, day }) => <Item key={item.id + day} title={item.title} detail={`${dayLabel(day)}, ${item.direction === 'in' ? '+' : '-'}${pounds(item.amount)}`} onPress={() => setEditing(item)} />}
        </Few>
        {next.length ? null : <Hint>Nothing due.</Hint>}
      </BoardCard>
    ) },
    categories: { title: 'Where it goes', icon: 'bar-chart-2', full: true, node: byCategory.length ? (
      <Section title="Where it goes">
        <Card>
          {byCategory.map((c) => (
            <View key={c.value}>
              <View style={{ flexDirection: 'row' }}><T kind="small" color={colors.ink} style={{ flex: 1 }}>{c.label}</T><T kind="small" strong color={colors.ink}>{pounds(c.spent)}</T></View>
              <Progress done={c.spent} total={byCategory[0].spent} tone="violet" label={`${c.label}: ${pounds(c.spent)}`} />
            </View>
          ))}
        </Card>
      </Section>
    ) : <Card><T kind="small">Where it goes shows up here once you add costs.</T></Card> },
  }, ['month', 'subscriptions', 'bills', 'income', 'next', 'categories'].map((id) => ({ id })));

  return (
    <>
      <Screen root title="Money" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} action={<>{arrange}<AccountButton /></>} loads={[all]}>
        {page}
      </Screen>
      {editing ? <MoneySheet initial={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

function Total({ label, amount, warn }: { label: string; amount: number; warn?: boolean }) {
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
