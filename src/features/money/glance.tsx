import { Avatar } from '@/components/account-button';
import { BoardCard, Hint, Item } from '@/components/board';
import { T } from '@/components/ui';
import { useMoney } from '@/features/dashboard/data';
import { addDays, dayLabel, today } from '@/lib/dates';
import { pounds, sum } from '@/lib/money';
import { monthRange, paymentsBetween } from './schedule';

/** This month's money on the home dashboard. */
export function MoneyGlance() {
  const items = useMoney().data ?? [];
  const month = paymentsBetween(items, ...monthRange(today().slice(0, 7)));
  const total = (direction: 'in' | 'out') => sum(month.filter((p) => p.item.direction === direction).map((p) => p.item.amount));
  const next = paymentsBetween(items.filter((i) => i.direction === 'out'), today(), addDays(today(), 14)).slice(0, 2);
  return (
    <BoardCard title="Money" icon="credit-card" tone="indigo" href="/money">
      {items.length ? (
        <>
          <T kind="heading" size={24} accessibilityRole="none">{pounds(total('in') - total('out'))}</T>
          <T kind="small" size={13}>left over this month</T>
          {next.map(({ item, day }) => (
            <Item key={item.id + day} title={`${item.title}, ${pounds(item.amount)}`} detail={dayLabel(day)} end={item.paid_by ? <Avatar id={item.paid_by} size={22} /> : null} />
          ))}
        </>
      ) : <Hint>Add your subscriptions, bills and income.</Hint>}
    </BoardCard>
  );
}
