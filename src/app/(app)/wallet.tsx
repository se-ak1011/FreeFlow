import { useState } from 'react';
import { View } from 'react-native';
import { Sheet } from '@/components/forms';
import { Button, Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { AskPin, checkPin, useAutoLock } from '@/features/locked/lock';
import { openCard, useWallet, type Inside } from '@/features/wallet/api';
import { endOf, kindIcon, presets } from '@/features/wallet/cards';
import { LockedCardSheet, LockedForm, LoyaltyForm, LoyaltySheet } from '@/features/wallet/sheets';
import { today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import type { WalletCard } from '@/lib/types';

type Preset = (typeof presets)[number];
type Open = { what: 'add' } | { what: 'loyalty' | 'change loyalty'; card: WalletCard } | { what: 'new loyalty' } | { what: 'pin'; card: WalletCard } | { what: 'pin first'; preset: Preset }
  | { what: 'locked' | 'change locked'; card: WalletCard; inside: Inside } | { what: 'new locked'; preset: Preset };

/** Loyalty cards show right away. The rest asks for the PIN, which is only kept here, so leaving the page locks it. */
export default function Wallet() {
  const { me, partnerName } = useCouple();
  const cards = useWallet();
  const [pin, setPin] = useState<string | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const lock = () => { setPin(null); setOpen((o) => (o && (o.what.includes('locked') || o.what.startsWith('pin')) ? null : o)); };
  const covered = useAutoLock(pin !== null, lock);
  if (covered && pin && open?.what !== 'new locked' && open?.what !== 'change locked') return <Screen title="Wallet"><View /></Screen>;

  const all = cards.data ?? [];
  const loyalty = all.filter((c) => c.kind === 'loyalty');
  const rest = all.filter((c) => c.kind !== 'loyalty').sort((a, b) => (a.expires_on ?? '9999').localeCompare(b.expires_on ?? '9999') || a.title.localeCompare(b.title));
  const close = () => setOpen(null);
  const see = async (card: WalletCard, code: string) => { const inside = await openCard(code, card.id); setPin(code); setOpen({ what: 'locked', card, inside }); };
  const tap = (card: WalletCard) => {
    tick();
    if (card.kind === 'loyalty') setOpen({ what: 'loyalty', card });
    else if (pin) see(card, pin).catch(() => { setPin(null); setOpen({ what: 'pin', card }); });
    else setOpen({ what: 'pin', card });
  };
  const choose = (preset: Preset) => setOpen(preset.kind === 'loyalty' ? { what: 'new loyalty' } : pin ? { what: 'new locked', preset } : { what: 'pin first', preset });
  const row = (card: WalletCard) => {
    const end = endOf(card, today());
    const whose = card.user_id !== me.id ? `From ${partnerName}` : card.relationship_id ? `You and ${partnerName}` : '';
    return <Row key={card.id} icon={kindIcon[card.kind]} tone={card.kind === 'loyalty' ? 'lilac' : 'indigo'} title={card.title} detail={[end?.text, whose].filter(Boolean).join(' · ') || undefined} lit={end?.soon} onPress={() => tap(card)} />;
  };
  return (
    <>
      <Screen title="Wallet" loads={[cards]} action={pin ? <Button small kind="soft" icon="lock" label="Lock" onPress={() => { tick(); lock(); }} /> : undefined}>
        <Button label="Add a card" icon="plus" onPress={() => setOpen({ what: 'add' })} />
        {all.length ? null : <Empty text="Loyalty cards, your NHS or SESPA number, passports, exemptions: put them in once, and have them with you." />}
        {loyalty.length ? <Section title="For the till"><List>{loyalty.map(row)}</List></Section> : null}
        {rest.length ? <Section title="Behind your PIN"><List>{rest.map(row)}</List></Section> : null}
        <T kind="small">Names and end dates show here. Numbers and photos open with your PIN, and Flow never sees them. A picture of a passport or ID is handy to have, but it doesn’t count as the real one.</T>
      </Screen>
      {open?.what === 'add' ? (
        <Sheet title="What do you want to add?" onClose={close}>
          <List>{presets.map((p) => <Row key={p.name} icon={p.icon} title={p.name} detail={p.about} onPress={() => choose(p)} />)}</List>
        </Sheet>
      ) : null}
      {open?.what === 'loyalty' ? <LoyaltySheet card={open.card} onClose={close} onEdit={open.card.user_id === me.id ? () => setOpen({ what: 'change loyalty', card: open.card }) : undefined} /> : null}
      {open?.what === 'new loyalty' ? <LoyaltyForm onClose={close} /> : null}
      {open?.what === 'change loyalty' ? <LoyaltyForm card={open.card} onClose={close} /> : null}
      {open?.what === 'pin' ? <AskPin title={open.card.title} onClose={close} onPin={(code) => see(open.card, code)} /> : null}
      {open?.what === 'pin first' ? <AskPin title={open.preset.name} onClose={close} onPin={async (code) => { await checkPin(code); setPin(code); setOpen({ what: 'new locked', preset: open.preset }); }} /> : null}
      {open?.what === 'locked' ? <LockedCardSheet card={open.card} inside={open.inside} onClose={close} onEdit={open.card.user_id === me.id ? () => setOpen({ ...open, what: 'change locked' }) : undefined} /> : null}
      {open?.what === 'new locked' && pin ? <LockedForm pin={pin} preset={open.preset} onClose={close} /> : null}
      {open?.what === 'change locked' && pin ? <LockedForm pin={pin} card={open.card} inside={open.inside} onClose={close} /> : null}
    </>
  );
}
