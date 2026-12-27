import { useState } from 'react';
import { View } from 'react-native';
import { BoardCard, Few, Hint, Item, More } from '@/components/board';
import { Chips, DateField, Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useSplits } from '@/features/dashboard/data';
import { useAction } from '@/lib/data';
import { addDays, dayLabel, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { success } from '@/lib/haptics';
import { parseAmount, pounds } from '@/lib/money';
import type { SplitBill } from '@/lib/types';
import { space } from '@/theme';
import { deleteBill, saveBill, saveDues, type BillDraft } from './api';
import { repeatOptions } from './content';
import { between, duesOf, openDues, partsOf, type Due } from './split';

const usual = [
  { title: 'Rent', category: 'home' }, { title: 'Electricity and gas', category: 'bills' }, { title: 'Water', category: 'bills' },
  { title: 'Internet', category: 'phone' }, { title: 'Council tax', category: 'bills' }, { title: 'TV licence', category: 'bills' },
];
const capital = (name: string) => name[0].toUpperCase() + name.slice(1);

/** Rent, bills and internet that two housemates split: what is open between them, and what comes next. */
export function HouseBillsCard() {
  const { me, partnerName, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const bills = useSplits().data ?? [];
  const [editing, setEditing] = useState<BillDraft | null>(null);
  const [due, setDue] = useState<Due | null>(null);
  const now = today();
  const open = openDues(bills, now);
  const balance = between(open, me.id);
  const next = bills.flatMap((b) => duesOf(b, addDays(now, 1), addDays(now, 31))).sort((a, b) => a.day.localeCompare(b.day));
  const settle = async (some: Due[]) => { if (await act(() => saveDues(relationshipId, some.map((d) => ({ bill_id: d.bill.id, due_on: d.day, amount: d.amount, settled: true }))))) success(); };
  const owes = (d: Due) => (d.bill.paid_by === me.id ? `${capital(partnerName)} pays you ${pounds(d.due)}` : `You pay ${partnerName} ${pounds(d.due)}`);
  const fresh = (): BillDraft => ({ title: '', category: 'bills', amount: 0, repeats: 'monthly', starts_on: now, ends_on: null, paid_by: me.id, payer_share: 50 });
  return (
    <BoardCard title="House bills" icon="home" tone="plum" addLabel="New house bill" onAdd={() => setEditing(fresh())}>
      {bills.length ? (
        <>
          <T kind="heading" size={20} accessibilityRole="none">{!balance ? 'You’re even' : balance > 0 ? `${capital(partnerName)} owes you ${pounds(balance)}` : `You owe ${partnerName} ${pounds(-balance)}`}</T>
          {open.length ? (
            <View>
              <Few items={open} max={4}>
                {(d) => <Item key={d.bill.id + d.day} title={`${d.bill.title}, ${dayLabel(d.day)}`} detail={owes(d)} check={`Paid back: ${d.bill.title}, ${dayLabel(d.day)}`} onCheck={() => settle([d])} onPress={() => setDue(d)} />}
              </Few>
              {open.length > 1 ? <Button small kind="soft" icon="check" label="All of this is paid back" busy={busy} onPress={() => void settle(open)} /> : null}
            </View>
          ) : null}
          {next.length ? <T kind="label" size={14}>Coming up</T> : null}
          <Few items={next} max={3}>
            {(d) => <Item key={d.bill.id + d.day} title={`${d.bill.title}, ${dayLabel(d.day)}`} detail={`${pounds(d.amount)}, your part ${pounds(partsOf(d.bill, d.amount)[d.bill.paid_by === me.id ? 'payer' : 'other'])}`} onPress={() => setDue(d)} />}
          </Few>
          <More label={`All house bills (${bills.length})`}>
            {bills.map((b) => <Item key={b.id} title={b.title} detail={`${pounds(b.amount)} ${repeatOptions.find((r) => r.value === b.repeats)!.short}, ${b.paid_by === me.id ? 'you pay it' : `${partnerName} pays it`}, ${shareText(b, me.id)}`} onPress={() => setEditing(b)} />)}
          </More>
        </>
      ) : <Hint>Rent, electricity, internet: say who pays it, and the app keeps count of who owes what. Your own part shows up in your money by itself.</Hint>}
      {editing ? <BillSheet initial={editing} onClose={() => setEditing(null)} /> : null}
      {due ? <DueSheet due={due} onClose={() => setDue(null)} onSettle={() => { setDue(null); void settle([due]); }} /> : null}
    </BoardCard>
  );
}

const shareText = (b: Pick<SplitBill, 'payer_share' | 'paid_by'>, me: string) => (b.payer_share === 50 ? 'half each' : `your part is ${b.paid_by === me ? b.payer_share : 100 - b.payer_share}%`);

/** One time that a bill came, which can be more or less than usual. */
function DueSheet({ due, onClose, onSettle }: { due: Due; onClose: () => void; onSettle: () => void }) {
  const { me, partnerName, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [text, setText] = useState(String(due.amount));
  const amount = parseAmount(text);
  const mine = due.bill.paid_by === me.id;
  const save = async () => { if (await act(() => saveDues(relationshipId, [{ bill_id: due.bill.id, due_on: due.day, amount: amount!, settled: due.settled }]))) { success(); onClose(); } };
  return (
    <Sheet title={`${due.bill.title}, ${dayLabel(due.day)}`} onClose={onClose}>
      <Field label="What was the whole bill this time, in pounds?" keyboardType="decimal-pad" value={text} onChangeText={setText} maxLength={13} />
      {amount ? <T kind="small">{`${mine ? `You pay it, and ${partnerName} gives you` : `${capital(partnerName)} pays it, and you give them`} ${pounds(partsOf(due.bill, amount).other)}. The other times stay as they are.`}</T> : null}
      {amount && amount !== due.amount ? <Button label="Save" busy={busy} onPress={() => void save()} />
        : due.day <= today() ? <Button icon="check" label="It’s paid back" busy={busy} onPress={onSettle} /> : null}
    </Sheet>
  );
}

export function BillSheet({ initial, onClose }: { initial: BillDraft | SplitBill; onClose: () => void }) {
  const colors = useColors();
  const { me, partner, partnerName, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const { id, title, category, repeats, starts_on, ends_on, paid_by } = initial;
  const [bill, setBill] = useState({ title, category, repeats, starts_on, ends_on, paid_by });
  const [text, setText] = useState(initial.amount ? String(initial.amount) : '');
  const [half, setHalf] = useState(initial.payer_share === 50);
  const [part, setPart] = useState(String(paid_by === me.id ? initial.payer_share : 100 - initial.payer_share));
  const amount = parseAmount(text);
  const typed = /^\d{1,3}([.,]\d{1,2})?$/.test(part.trim()) ? Number(part.trim().replace(',', '.')) : NaN;
  const mine = half ? 50 : typed;
  const fits = mine >= 0 && mine <= 100;
  const payer_share = bill.paid_by === me.id ? mine : Math.round((100 - mine) * 100) / 100;
  const parts = amount && fits ? partsOf({ payer_share }, amount) : null;
  const wrongEnd = Boolean(bill.repeats !== 'once' && bill.ends_on && bill.ends_on < bill.starts_on);
  const save = async () => {
    if (!await act(() => saveBill(relationshipId, { ...bill, id, title: bill.title.trim(), ends_on: bill.repeats === 'once' ? null : bill.ends_on, amount: amount!, payer_share }))) return;
    success();
    onClose();
  };
  return (
    <Sheet title={id ? 'Edit house bill' : 'New house bill'} onClose={onClose}>
      {id ? null : <Chips options={usual.map((u) => ({ value: u.title, label: u.title }))} value={bill.title} onChange={(v) => setBill({ ...bill, ...usual.find((u) => u.title === v)! })} />}
      <Field label="What is it?" placeholder="Rent" value={bill.title} onChangeText={(v) => setBill({ ...bill, title: v })} maxLength={100} />
      <Field label="The whole bill, in pounds" placeholder="900" keyboardType="decimal-pad" value={text} onChangeText={setText} maxLength={13} />
      <Chips label="How often?" options={repeatOptions} value={bill.repeats} onChange={(v) => setBill({ ...bill, repeats: v })} />
      <DateField label={bill.repeats === 'once' ? 'When' : id ? 'First payment' : 'Next payment'} value={bill.starts_on} onChange={(v) => v && setBill({ ...bill, starts_on: v })} />
      {partner ? <Chips label="Whose account does it leave?" options={[{ value: me.id, label: 'Mine' }, { value: partner.id, label: `${partner.display_name}’s` }]} value={bill.paid_by} onChange={(v) => setBill({ ...bill, paid_by: v })} /> : null}
      <Chips label="How do you split it?" options={[{ value: true, label: 'Half each' }, { value: false, label: 'Another way' }]} value={half} onChange={setHalf} />
      {half ? null : <Field label="Your part, in percent" keyboardType="decimal-pad" value={part} onChangeText={setPart} maxLength={6} hint="Such as 60, when you have the bigger room." />}
      {parts ? <T kind="small">{`You ${pounds(parts[bill.paid_by === me.id ? 'payer' : 'other'])}, ${partnerName} ${pounds(parts[bill.paid_by === me.id ? 'other' : 'payer'])}.`}</T> : null}
      {bill.repeats === 'once' ? null : <DateField label="Stops after (optional)" optional value={bill.ends_on} onChange={(v) => setBill({ ...bill, ends_on: v })} />}
      {wrongEnd ? <T kind="small" color={colors.danger}>It stops before the first payment.</T> : null}
      <Button label="Save" busy={busy} disabled={!bill.title.trim() || !amount || !fits || wrongEnd} onPress={() => void save()} />
      <View style={{ gap: space.s }}>
        {id ? <Button label="Delete" kind="danger" onPress={() => confirm('Delete this bill?', `What was paid back for it goes too${partner ? ', for both of you' : ''}. If it only stopped, choose when it stops instead.`, 'Delete', async () => { if (await act(() => deleteBill(id))) onClose(); })} /> : null}
      </View>
    </Sheet>
  );
}
