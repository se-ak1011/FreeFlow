import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { BoardCard, Few, Hint, Item } from '@/components/board';
import type { Widget } from '@/components/layout';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Card, Icon, IconButton, Progress, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { businessMoney } from '@/features/business/household';
import { useBusinessMoney, useMoney, useSplits } from '@/features/dashboard/data';
import { addMonths, dayLabel, monthLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { pounds, sum } from '@/lib/money';
import type { MoneyItem } from '@/lib/types';
import { space } from '@/theme';
import type { MoneyDraft } from './api';
import { inCategories, outCategories, repeatOptions, yearlyCost } from './content';
import { MoneyNow, useMoneyNow } from './current';
import { MoneySheet, newMoney } from './money-sheet';
import { PotsCard, TargetsCard } from './plan-cards';
import { BillSheet, HouseBillsCard } from './split-card';
import { monthRange, paymentDates, paymentsBetween } from './schedule';

/** The cards about this month, and the sheet they open. */
export function usePresentMoney(): { widgets: Record<string, Widget | false>; sheet: ReactNode } {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [editing, setEditing] = useState<MoneyDraft | null>(null);
  const { kind } = useCouple();
  const bills = useSplits().data ?? [];
  const [bill, setBill] = useState<string | null>(null);
  const opened = bills.find((b) => b.id === bill);
  const items = useMoney().data ?? [];
  const now = today();
  const thisMonth = month === now.slice(0, 7);
  const [from, to] = monthRange(month);
  const payments = paymentsBetween(items, from, to);
  const total = (some: typeof payments) => sum(some.map((p) => p.item.amount));
  const work = businessMoney(useBusinessMoney(), from, to);
  const incoming = sum([total(payments.filter((p) => p.item.direction === 'in')), work.incoming]);
  const outgoing = sum([total(payments.filter((p) => p.item.direction === 'out')), work.outgoing]);
  const ahead = useMoneyNow();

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
    <Item key={item.id} title={item.title} onPress={() => (item.split ? setBill(item.split) : setEditing(item))}
      detail={`${pounds(item.amount)} ${repeatOptions.find((r) => r.value === item.repeats)!.short}${item.repeats === 'once' ? `, ${dayLabel(item.starts_on)}` : item.starts_on > to ? `, from ${dayLabel(item.starts_on)}` : item.ends_on ? `, until ${dayLabel(item.ends_on)}` : ''}${item.by_hand ? ', you pay it yourself' : ''}`}
      end={item.paid_by ? <Avatar id={item.paid_by} size={22} /> : null} />
  );

  const widgets: Record<string, Widget | false> = {
    month: { title: 'This month', icon: 'credit-card', full: true, node: (
      <Card style={{ padding: space.m }}>
        <View style={styles.month}>
          <IconButton name="chevron-left" label="Previous month" onPress={() => setMonth(addMonths(month, -1))} />
          <T kind="heading" size={19} style={{ flex: 1, textAlign: 'center' }}>{monthLabel(month)}</T>
          <IconButton name="chevron-right" label="Next month" onPress={() => setMonth(addMonths(month, 1))} />
        </View>
        <View style={styles.totals}>
          {thisMonth ? <View style={{ flex: 1 }}><MoneyNow /></View> : <><Total label="Incoming" amount={incoming} /><Total label="Outgoing" amount={outgoing} /></>}
        </View>
        {incoming ? <Progress done={outgoing} total={incoming} tone="violet" label={`${Math.round((outgoing / incoming) * 100)}% of this month’s incoming is outgoing`} /> : null}
        <T kind="small" style={{ textAlign: 'center' }}>
          {!items.length && !work.incoming && !work.outgoing ? 'Add your incoming and outgoing below, and this adds it up for you.'
            : thisMonth ? `${ahead.incoming || ahead.outgoing ? 'Incoming and outgoing are what is still to come.' : 'Nothing more to come this month.'} All of this month: ${pounds(incoming)} incoming, ${pounds(outgoing)} outgoing.`
            : `Planned for ${monthLabel(month)}.`}
        </T>
        {work.incoming || work.outgoing ? (
          <T kind="small" style={{ textAlign: 'center' }}>{`Your businesses are in this: ${pounds(work.incoming)} incoming and ${pounds(work.outgoing)} outgoing.${work.tax ? ` ${pounds(work.tax)} of it is for the tax.` : ''}`}</T>
        ) : null}
      </Card>
    ) },
    split: kind === 'housemates' && { title: 'House bills', icon: 'home', full: true, node: <HouseBillsCard /> },
    targets: { title: 'Savings targets', icon: 'target', full: true, node: <TargetsCard on="present" /> },
    where: { title: 'Outgoing', icon: 'pie-chart', full: true, node: (
      <BoardCard title="Outgoing" icon="pie-chart" tone="violet" addLabel="New bill or cost" onAdd={() => setEditing(newMoney('out', 'subscription'))}>
        {byCategory.map((c) => <Category key={c.value} name={c.label} spent={c.spent} most={byCategory[0].spent} count={c.items.length}
          note={c.value === 'subscription' && subscriptionYear ? `${pounds(sum([subscriptionYear / 12]))} a month, ${pounds(Math.round(subscriptionYear))} a year` : undefined}>{c.items.map(line)}</Category>)}
        {byCategory.length ? null : <Hint>Rent, bills, subscriptions, a one-off repair. Tap + to add the first.</Hint>}
      </BoardCard>
    ) },
    income: { title: 'Incoming', icon: 'arrow-down-left', full: true, node: (
      <BoardCard title="Incoming" icon="arrow-down-left" tone="periwinkle" addLabel="New income" onAdd={() => setEditing(newMoney('in', inCategories[0].value))}>
        <Few items={income} max={6}>{line}</Few>
        {income.length ? null : <Hint>Salaries and anything else you receive.</Hint>}
      </BoardCard>
    ) },
    pots: { title: kind === 'couple' ? 'What we have' : 'What I have', icon: 'archive', full: true, node: <PotsCard /> },
  };
  return { widgets, sheet: opened ? <BillSheet initial={opened} onClose={() => setBill(null)} /> : editing ? <MoneySheet initial={editing} onClose={() => setEditing(null)} /> : null };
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

function Total({ label, amount }: { label: string; amount: number }) {
  return (
    <View style={styles.total} accessible accessibilityLabel={`${label}: ${pounds(amount)}`}>
      <T kind="small" size={13}>{label}</T>
      <T kind="label" size={17}>{pounds(amount)}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  month: { flexDirection: 'row', alignItems: 'center', marginTop: -space.s },
  // The amounts go over two rows when the text is too large for three next to each other.
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  total: { flexGrow: 1, minWidth: '28%', alignItems: 'center' },
});
