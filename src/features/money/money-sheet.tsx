import { useState } from 'react';
import { Chips, DateField, Field, Segments, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, T } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { addDays, dayLabel, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { success } from '@/lib/haptics';
import { parseAmount } from '@/lib/money';
import type { MoneyItem } from '@/lib/types';
import { deleteMoneyItem, saveMoneyItem, savePaid, type MoneyDraft } from './api';
import { notPaid, startByHand, toPay } from './by-hand';
import { paymentDates } from './schedule';
import { inCategories, outCategories, repeatOptions } from './content';

export const newMoney = (direction: MoneyItem['direction'], category: string): MoneyDraft =>
  ({ direction, title: '', amount: 0, category, repeats: 'monthly', starts_on: today(), ends_on: null, paid_by: null });

export function MoneySheet({ initial, onClose }: { initial: MoneyDraft; onClose: () => void }) {
  const colors = useColors();
  const { people, relationshipId } = useMine();
  const { act, busy } = useAction();
  const [item, setItem] = useState(initial);
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const { id, direction, title, repeats, starts_on, ends_on } = item;
  const value = parseAmount(amount);
  const wrongEnd = Boolean(ends_on && ends_on < starts_on);
  const save = async () => {
    const ends = repeats === 'once' ? null : ends_on;
    if (!await act(() => saveMoneyItem(relationshipId, { ...item, title: title.trim(), amount: value!, ends_on: ends, ...(!item.by_hand || direction === 'in' ? { by_hand: false, paid_until: null, paid_on: null } : initial.by_hand ? {} : startByHand(item, today())) }))) return;
    success();
    onClose();
  };
  return (
    <Sheet title={id ? 'Edit' : direction === 'in' ? 'Incoming' : 'Outgoing'} onClose={onClose}>
      {id && initial.by_hand && item === initial ? <Paid item={initial as MoneyItem} onDone={onClose} /> : null}
      <Chips options={[{ value: 'out', label: 'Outgoing' }, { value: 'in', label: 'Incoming' }] as const} value={direction}
        onChange={(v) => setItem({ ...item, direction: v, category: v === direction ? item.category : v === 'in' ? 'salary' : 'subscription' })} />
      <Field label="What is it?" placeholder={direction === 'in' ? 'My salary' : 'Netflix'} value={title} onChangeText={(v) => setItem({ ...item, title: v })} maxLength={200} />
      <Field label="Amount in pounds" placeholder="9.99" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} maxLength={13} />
      <Chips label="How often?" options={repeatOptions} value={repeats} onChange={(v) => setItem({ ...item, repeats: v })} />
      <DateField label={repeats === 'once' ? 'When' : id ? 'First payment' : 'Next payment'} value={starts_on} onChange={(v) => v && setItem({ ...item, starts_on: v })} />
      {direction === 'out' ? (
        <>
          <Segments label="How is it paid?" options={[{ value: false, label: 'By itself' }, { value: true, label: 'I pay it' }]} value={Boolean(item.by_hand)} onChange={(by_hand) => setItem({ ...item, by_hand })} />
          <T kind="small">{item.by_hand ? 'It shows at the top of Home until someone says it’s paid.' : 'Direct debit, standing order or card. You only see it coming.'}</T>
        </>
      ) : null}
      <Chips label="Type" options={direction === 'in' ? inCategories : outCategories} value={item.category} onChange={(v) => setItem({ ...item, category: v })} />
      {people.length ? <Chips label={direction === 'in' ? 'Whose is it?' : 'Who pays?'} options={[...people.slice(1), { value: null, label: 'Both of us' }]} value={item.paid_by} onChange={(v) => setItem({ ...item, paid_by: v })} /> : null}
      {repeats === 'once' ? null : <DateField label="Stops after (optional)" optional value={ends_on} onChange={(v) => setItem({ ...item, ends_on: v })} />}
      {wrongEnd ? <T kind="small" color={colors.danger}>It stops before the first payment.</T> : null}
      <Button label="Save" busy={busy} disabled={!title.trim() || !value || wrongEnd} onPress={() => void save()} />
      {id ? (
        <Button label="Delete" kind="danger" onPress={() => confirm('Delete this?', 'It also disappears from earlier months. If it was cancelled, choose when it stops instead.', 'Delete',
          async () => { if (await act(() => deleteMoneyItem(id))) onClose(); })} />
      ) : null}
    </Sheet>
  );
}

/** The first one that is still open, to tick off. After that, a way back. */
function Paid({ item, onDone }: { item: MoneyItem; onDone: () => void }) {
  const { act, busy } = useAction();
  const set = async (values: Parameters<typeof savePaid>[1]) => { if (await act(() => savePaid(item.id, values))) { success(); onDone(); } };
  const [next] = toPay([item], addDays(today(), 31));
  const last = item.paid_until && item.paid_on ? paymentDates(item, item.starts_on, item.paid_until).at(-1) : null;
  return (
    <>
      {next ? <Button icon="check" busy={busy} label={`I’ve paid it: ${dayLabel(next.day)}`} onPress={() => void set({ paid_until: next.day, paid_on: today() })} /> : null}
      {last ? <Button small kind="plain" label={`Not paid after all: ${dayLabel(last)}`} onPress={() => void set(notPaid(item))} /> : null}
    </>
  );
}
