import { useState } from 'react';
import { View } from 'react-native';
import { More } from '@/components/board';
import { Chips, DateField, Field, Segments, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, T } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { useMoney, usePots } from '@/features/dashboard/data';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { success } from '@/lib/haptics';
import { parseAmount } from '@/lib/money';
import type { Horizon } from '@/lib/types';
import { space } from '@/theme';
import { deletePot, savePot, type PotDraft } from './api';
import { kindOf, potKinds } from './plans';
import { leftOver, targetText } from './targets';

export const newPot = (kind: string, more: Partial<PotDraft> = {}): PotDraft =>
  ({ kind, title: '', balance: 0, monthly: 0, growth: kindOf({ kind }).growth, target: null, target_on: null, owner_id: null, horizon: 'future', ...more });

const groups = [{ value: 'cash', label: 'Cash' }, { value: 'later', label: 'For later' }, { value: 'debt', label: 'Owed' }] as const;
const pages: { value: Horizon; label: string }[] = [{ value: 'present', label: 'Now' }, { value: 'future', label: 'Later' }, { value: 'generations', label: 'Long term' }];
const text = (n: number | null) => (n ? String(n) : '');
/** Empty means nothing, which is fine here. Null when it isn't an amount. */
const amountOf = (typed: string) => (/^[£\s0.,]*$/.test(typed) ? 0 : parseAmount(typed));

/** `target`: opened to set a savings target, so that part comes first. */
export function PotSheet({ initial, target: aiming, onClose, onThink }: { initial: PotDraft; target?: boolean; onClose: () => void; /** For who first wants to talk a new one through. */ onThink?: (id: string) => void }) {
  const colors = useColors();
  const { people, relationshipId, forGood, couple } = useMine();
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
  const save = async (then: (id: string) => void) => {
    let id = '';
    if (!await act(async () => { id = await savePot(relationshipId, {
      ...pot, title: pot.title.trim() || kind.label, balance: values.balance!, monthly: values.monthly!, growth: values.growth!,
      target: !debt && !child && values.target ? values.target : null, target_on: debt ? null : pot.target_on,
    }); })) return;
    success();
    then(id);
  };
  const free = leftOver(useMoney().data ?? [], (usePots().data ?? []).filter((p) => p.id !== pot.id), today());
  // Answers "how long until we can afford it?" while you type.
  const answer = aiming && valid ? targetText({ ...pot, id: '', target: values.target, balance: values.balance!, monthly: values.monthly!, growth: values.growth! }, free, today()) : null;
  const goal = (
    <>
      <Field label={aiming ? 'What does it cost, £' : 'Savings target (optional)'} placeholder={aiming ? '350' : '5,000'} keyboardType="decimal-pad" value={target} onChangeText={setTarget} maxLength={13} autoFocus={aiming && Boolean(initial.title) && !initial.id} />
      {aiming || values.target ? <Segments label="When would you like it?" options={pages} value={pot.horizon} onChange={(horizon) => setPot({ ...pot, horizon })} /> : null}
      {aiming || values.target ? <DateField label="By when? (optional)" optional value={pot.target_on} onChange={(target_on) => setPot({ ...pot, target_on })} /> : null}
    </>
  );
  const interest = (
      <Field label={debt ? 'Interest a year, %' : 'Growth a year, %'} keyboardType="decimal-pad" value={growth} onChangeText={setGrowth} maxLength={4}
        hint={debt ? 'It’s on your statement.' : kind.invested ? 'A guess. 5 is a common one for investments, and nobody can promise it.' : 'The interest you get. Change it to your own.'} />
  );
  const whose = (
      people.length ? <Chips label="Whose is it?" options={[{ value: null as string | null, label: 'Both of us' }, ...people.slice(1)]} value={pot.owner_id} onChange={(owner_id) => setPot({ ...pot, owner_id })} /> : null
  );
  return (
    <Sheet title={pot.id ? 'Edit' : aiming ? 'New savings target' : child ? 'For a child' : debt ? (couple ? 'What we owe' : 'What I owe') : couple ? 'What we have' : 'What I have'} onClose={onClose}>
      <Field label={aiming ? 'What is it for?' : child ? 'For whom?' : 'Name'} placeholder={aiming ? 'A holiday' : kind.label} value={pot.title} onChangeText={(title) => setPot({ ...pot, title })} maxLength={100} />
      {aiming ? goal : null}
      {child || aiming ? null : <Chips options={groups} value={kind.group as 'cash' | 'later' | 'debt'} onChange={(group) => choose(potKinds.find((k) => k.group === group && k.value !== 'current')!.value)} />}
      {aiming ? null : <Chips label="What is it?" options={potKinds.filter((k) => k.group === kind.group)} value={pot.kind} onChange={choose} />}
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <View style={{ flex: 1 }}><Field label={debt ? 'Still owed, £' : 'In it now, £'} placeholder="0" keyboardType="decimal-pad" value={balance} onChangeText={setBalance} maxLength={13} /></View>
        <View style={{ flex: 1 }}><Field label={debt ? 'Paid each month, £' : 'Each month, £'} placeholder="0" keyboardType="decimal-pad" value={monthly} onChangeText={setMonthly} maxLength={11} /></View>
      </View>
      {answer ? <T strong accessibilityLiveRegion="polite">{answer}</T> : null}
      {pot.kind === 'pension' ? <T kind="small">Each month: count what your employer and tax relief add too.</T> : pot.kind === 'lisa' ? <T kind="small">The 25% from the government is added for you, on up to £4,000 a year.</T> : null}
      {child ? <DateField label="Turns 18 on (optional)" optional value={pot.target_on} onChange={(target_on) => setPot({ ...pot, target_on })} /> : null}
      {aiming ? null : interest}
      {aiming || debt || child ? null : goal}
      {aiming ? (
        <More label="More: where you keep it, interest, whose it is">
          <Chips label="Where do you keep it?" options={potKinds.filter((k) => k.group === 'cash' || k.isa)} value={pot.kind} onChange={choose} />
          {interest}
          {whose}
        </More>
      ) : whose}
      {pot.target_on && pot.target_on <= today() ? <T kind="small" color={colors.danger}>That day has passed.</T> : null}
      <Button label="Save" busy={busy} disabled={!valid} onPress={() => void save(onClose)} />
      {onThink && !pot.id ? <Button label="Save and think it through" kind="soft" icon="message-circle" disabled={!valid || busy} onPress={() => void save(onThink)} /> : null}
      {pot.id ? <Button label="Delete" kind="danger" onPress={() => confirm('Delete this?', forGood, 'Delete', async () => { if (await act(() => deletePot(pot.id!))) onClose(); })} /> : null}
      <T kind="small">You can both see and change this.</T>
    </Sheet>
  );
}
