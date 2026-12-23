import { useState } from 'react';
import { Chips, DateField, Field, Sheet } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { success } from '@/lib/haptics';
import { parseAmount } from '@/lib/money';
import type { MoneyItem } from '@/lib/types';
import { colors } from '@/theme';
import { deleteMoneyItem, saveMoneyItem, type MoneyDraft } from './api';
import { inCategories, outCategories, repeatOptions } from './content';

export const newMoney = (direction: MoneyItem['direction'], category: string): MoneyDraft =>
  ({ direction, title: '', amount: 0, category, repeats: 'monthly', starts_on: today(), ends_on: null, paid_by: null });

export function MoneySheet({ initial, onClose }: { initial: MoneyDraft; onClose: () => void }) {
  const { people, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [item, setItem] = useState(initial);
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const { id, direction, title, repeats, starts_on, ends_on } = item;
  const value = parseAmount(amount);
  const wrongEnd = Boolean(ends_on && ends_on < starts_on);
  const save = async () => {
    const ends = repeats === 'once' ? null : ends_on;
    if (!await act(() => saveMoneyItem(relationshipId, { ...item, title: title.trim(), amount: value!, ends_on: ends }))) return;
    success();
    onClose();
  };
  return (
    <Sheet title={id ? 'Edit' : direction === 'in' ? 'Money coming in' : item.category === 'subscription' ? 'New subscription' : 'Money going out'} onClose={onClose}>
      <Chips options={[{ value: 'out', label: 'Going out' }, { value: 'in', label: 'Coming in' }] as const} value={direction}
        onChange={(v) => setItem({ ...item, direction: v, category: v === direction ? item.category : v === 'in' ? 'salary' : 'subscription' })} />
      <Field label="What is it?" placeholder={direction === 'in' ? 'My salary' : 'Netflix'} value={title} onChangeText={(v) => setItem({ ...item, title: v })} maxLength={200} />
      <Field label="Amount in pounds" placeholder="9.99" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} maxLength={13} />
      <Chips label="How often?" options={repeatOptions} value={repeats} onChange={(v) => setItem({ ...item, repeats: v })} />
      <DateField label={repeats === 'once' ? 'When' : id ? 'First payment' : 'Next payment'} value={starts_on} onChange={(v) => v && setItem({ ...item, starts_on: v })} />
      <Chips label="Type" options={direction === 'in' ? inCategories : outCategories} value={item.category} onChange={(v) => setItem({ ...item, category: v })} />
      <Chips label={direction === 'in' ? 'Whose is it?' : 'Who pays?'} options={[...people.slice(1), { value: null, label: 'Both of us' }]} value={item.paid_by} onChange={(v) => setItem({ ...item, paid_by: v })} />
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
