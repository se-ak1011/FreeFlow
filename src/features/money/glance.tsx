import { Avatar } from '@/components/account-button';
import { BoardCard, Item } from '@/components/board';
import { useMoney } from '@/features/dashboard/data';
import { addDays, dayLabel, today } from '@/lib/dates';
import { pounds } from '@/lib/money';
import { MoneyNow } from './current';
import { paymentsBetween } from './schedule';

/** The money there is and what is still to come, on the home dashboard. */
export function MoneyGlance() {
  const next = paymentsBetween((useMoney().data ?? []).filter((i) => i.direction === 'out'), addDays(today(), 1), addDays(today(), 14)).slice(0, 2);
  return (
    <BoardCard title="Money" icon="credit-card" tone="indigo" href="/money">
      <MoneyNow />
      {next.map(({ item, day }) => (
        <Item key={item.id + day} title={`${item.title}, ${pounds(item.amount)}`} detail={dayLabel(day)} end={item.paid_by ? <Avatar id={item.paid_by} size={22} /> : null} />
      ))}
    </BoardCard>
  );
}
