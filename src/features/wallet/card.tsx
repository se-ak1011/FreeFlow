import { useState } from 'react';
import { BoardCard, Few, Hint, Item } from '@/components/board';
import { today } from '@/lib/dates';
import type { WalletCard } from '@/lib/types';
import { useWallet } from './api';
import { endOf } from './cards';
import { LoyaltySheet } from './sheets';

/** The loyalty cards, a tap away from the till, and what runs out soon. */
export function WalletBoard() {
  const cards = useWallet().data ?? [];
  const [open, setOpen] = useState<WalletCard | null>(null);
  const now = today();
  const ending = cards.filter((c) => endOf(c, now)?.soon);
  const loyalty = cards.filter((c) => c.kind === 'loyalty' && !ending.includes(c));
  return (
    <BoardCard title="Wallet" icon="credit-card" tone="indigo" href="/wallet">
      <Few items={[...ending, ...loyalty]}>{(c) => <Item key={c.id} title={c.title} detail={endOf(c, now)?.text} onPress={c.kind === 'loyalty' ? () => setOpen(c) : undefined} />}</Few>
      {ending.length || loyalty.length ? null : <Hint>Loyalty cards, health numbers, passports and exemptions, all in one place.</Hint>}
      {open ? <LoyaltySheet card={open} onClose={() => setOpen(null)} /> : null}
    </BoardCard>
  );
}
