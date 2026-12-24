import { useState } from 'react';
import { View } from 'react-native';
import { Chips, DateField, Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { success } from '@/lib/haptics';
import { parseAmount } from '@/lib/money';
import { space } from '@/theme';
import { deletePot, savePot, type PotDraft } from './api';
import { kindOf, potKinds } from './plans';

export const newPot = (kind: string, more: Partial<PotDraft> = {}): PotDraft =>
  ({ kind, title: '', balance: 0, monthly: 0, growth: kindOf({ kind }).growth, target: null, target_on: null, owner_id: null, ...more });

const groups = [{ value: 'cash', label: 'Cash' }, { value: 'later', label: 'For later' }, { value: 'debt', label: 'What we owe' }] as const;
const text = (n: number | null) => (n ? String(n) : '');
/** Empty means nothing, which is fine here. Null when it isn't an amount. */
const amountOf = (typed: string) => (/^[£\s0.,]*$/.test(typed) ? 0 : parseAmount(typed));

/** `target`: opened to set a savings target, so that part comes first. */
export function PotSheet({ initial, target: aiming, onClose }: { initial: PotDraft; target?: boolean; onClose: () => void }) {
  const colors = useColors();
  const { people, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [pot, setPot] = useState(initial);
  const [balance, setBalance] = useState(text(initial.balance));
  const [monthly, setMonthly] = useState(text(initial.monthly));
  const [growth, setGrowth] = useState(String(initial.growth));
  const [target, setTarget] = useState(text(initial.target));
  const kind = kindOf(pot);
  const child = kind.group === 'child';
  const debt = kind.group === 'debt';
  const values = { balance: amountOf(balance), monthly: amountOf(monthly), target: amountOf(target), growth: /^\d{1,2}([.,]\d)?$/.test(growth.trim()) ? Number(growth.replace(',', '.')) : null };
  const valid = Object.values(values).every((v) => v !== null) && (!aiming || values.target! > 0) && values.growth! <= 60;
  const choose = (value: string) => { setPot({ ...pot, kind: value }); setGrowth(String(kindOf({ kind: value }).growth)); };
  const save = async () => {
    if (!await act(() => savePot(relationshipId, {
      ...pot, title: pot.title.trim() || kind.label, balance: values.balance!, monthly: values.monthly!, growth: values.growth!,
      target: !debt && !child && values.target ? values.target : null, target_on: debt ? null : pot.target_on,
    }))) return;
    success();
    onClose();
  };
  const goal = (
    <>
      <Field label={aiming ? 'How much do you want to have?' : 'Savings target (optional)'} placeholder="5,000" keyboardType="decimal-pad" value={target} onChangeText={setTarget} maxLength={13} />
      {aiming || values.target ? <DateField label="By when? (optional)" optional value={pot.target_on} onChange={(target_on) => setPot({ ...pot, target_on })} /> : null}
    </>
  );
  return (
    <Sheet title={pot.id ? 'Edit' : aiming ? 'New savings target' : child ? 'For a child' : debt ? 'What we owe' : 'What we have'} onClose={onClose}>
      <Field label={aiming ? 'What is it for?' : child ? 'For whom?' : 'Name'} placeholder={aiming ? 'A holiday' : kind.label} value={pot.title} onChangeText={(title) => setPot({ ...pot, title })} maxLength={100} />
      {aiming ? goal : null}
      {child || aiming ? null : <Chips options={groups} value={kind.group as 'cash' | 'later' | 'debt'} onChange={(group) => choose(potKinds.find((k) => k.group === group && k.value !== 'current')!.value)} />}
      <Chips label={aiming ? 'Where do you keep it?' : 'What is it?'} options={potKinds.filter((k) => (aiming ? k.group === 'cash' || k.isa : k.group === kind.group))} value={pot.kind} onChange={choose} />
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <View style={{ flex: 1 }}><Field label={debt ? 'Still owed, £' : 'In it now, £'} placeholder="0" keyboardType="decimal-pad" value={balance} onChangeText={setBalance} maxLength={13} /></View>
        <View style={{ flex: 1 }}><Field label={debt ? 'Paid each month, £' : 'Each month, £'} placeholder="0" keyboardType="decimal-pad" value={monthly} onChangeText={setMonthly} maxLength={11} /></View>
      </View>
      {pot.kind === 'pension' ? <T kind="small">Each month: count what your employer and tax relief add too.</T> : pot.kind === 'lisa' ? <T kind="small">The 25% from the government is added for you, on up to £4,000 a year.</T> : null}
      {child ? <DateField label="Turns 18 on (optional)" optional value={pot.target_on} onChange={(target_on) => setPot({ ...pot, target_on })} /> : null}
      <Field label={debt ? 'Interest a year, %' : 'Growth a year, %'} keyboardType="decimal-pad" value={growth} onChangeText={setGrowth} maxLength={4}
        hint={debt ? 'It’s on your statement.' : kind.invested ? 'A guess. 5 is a common one for investments, and nobody can promise it.' : 'The interest you get. Change it to your own.'} />
      {aiming || debt || child ? null : goal}
      <Chips label="Whose is it?" options={[{ value: null as string | null, label: 'Both of us' }, ...people.slice(1)]} value={pot.owner_id} onChange={(owner_id) => setPot({ ...pot, owner_id })} />
      {pot.target_on && pot.target_on <= today() ? <T kind="small" color={colors.danger}>That day has passed.</T> : null}
      <Button label="Save" busy={busy} disabled={!valid} onPress={() => void save()} />
      {pot.id ? <Button label="Delete" kind="danger" onPress={() => confirm('Delete this?', 'It will be removed for both of you.', 'Delete', async () => { if (await act(() => deletePot(pot.id!))) onClose(); })} /> : null}
      <T kind="small">You can both see and change this.</T>
    </Sheet>
  );
}
