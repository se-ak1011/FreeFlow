import { BoardCard } from '@/components/board';
import { MoneyHidden } from '@/features/locked/money';
import { MoneySoon } from './current';

/** The money there is and the next bills, on the home dashboard. */
export function MoneyGlance() {
  return <BoardCard title="Money" icon="credit-card" tone="indigo" href="/money"><MoneyHidden><MoneySoon max={5} /></MoneyHidden></BoardCard>;
}
