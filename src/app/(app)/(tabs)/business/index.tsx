import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AccountButton } from '@/components/account-button';
import { AiNote } from '@/components/ai';
import { Board, BoardCard, Few, Hint, Item, QuickAdd } from '@/components/board';
import { Chips } from '@/components/forms';
import { Moving } from '@/components/motion';
import { Button, Card, IconButton, Row, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { readReceipt } from '@/features/ai/api';
import { addBusinessTask, businesses, clearBusinessTasks, setBusinessTaskDone, updateBusiness, type EntryDraft } from '@/features/business/api';
import { expenseCategories, stages, taxRates } from '@/features/business/content';
import { BusinessSheet, EntrySheet, newExpense, newIncome, Receipt } from '@/features/business/sheets';
import { claimable, taxPot } from '@/features/business/tax';
import { useAction, useLive } from '@/lib/data';
import { dayLabel, today } from '@/lib/dates';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { pounds, sum } from '@/lib/money';
import { pickPhoto, uploadPhoto } from '@/lib/photos';
import type { Business, BusinessEntry } from '@/lib/types';
import { space } from '@/theme';

export default function BusinessSpace() {
  const { partnerName } = useCouple();
  const all = useLive(['businesses'], businesses);
  const [chosen, setChosen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ business?: Business } | null>(null);
  const list = all.data ?? [];
  const business = list.find((b) => b.id === chosen) ?? list[0];
  const pots = list.map((b) => taxPot(b.business_entries, b.tax_rate).pot);
  return (
    <>
      <Screen root title="Business" action={<AccountButton alone={Boolean(business?.owner_id)} />} loads={[all]} locked={Boolean(business?.owner_id)}
        audience={!business ? 'Your ideas, alone or together' : business.owner_id ? `Only you can see ${business.name}` : `${business.name} is shared with ${partnerName}`}>
        {business ? (
          <>
            <Card style={{ padding: space.m }}>
              {list.length > 1 ? <Chips options={list.map((b) => ({ value: b.id, label: b.name }))} value={business.id} onChange={setChosen} /> : null}
              <Button small kind="soft" icon="plus" label="New business idea" onPress={() => setEditing({})} />
              {list.length > 1 ? <T kind="small" style={{ textAlign: 'center' }}>{pounds(sum(pots))} in all your tax pots together</T> : null}
            </Card>
            <Inside key={business.id} business={business} onEdit={() => setEditing({ business })} />
          </>
        ) : (
          <Card>
            <T kind="heading">What are you dreaming up?</T>
            <T>Give each business idea its own place, with to-dos, a tax pot and a vault for receipts.</T>
            <Button icon="plus" label="Add your first idea" onPress={() => setEditing({})} />
          </Card>
        )}
      </Screen>
      {editing ? <BusinessSheet business={editing.business} onClose={() => setEditing(null)} onSaved={setChosen} /> : null}
    </>
  );
}

function Inside({ business, onEdit }: { business: Business; onEdit: () => void }) {
  const { act } = useAction();
  const [entry, setEntry] = useState<{ draft: EntryDraft; note?: string } | null>(null);
  const [scanning, setScanning] = useState<'camera' | 'library' | null>(null);
  const pot = taxPot(business.business_entries, business.tax_rate);
  const income = business.business_entries.filter((e) => e.direction === 'in');
  const expenses = business.business_entries.filter((e) => e.direction === 'out');
  const open = business.business_tasks.filter((t) => !t.completed_at);
  const done = business.business_tasks.filter((t) => t.completed_at);

  /** Stores the photo first, so that it is safe even if nobody can read it. */
  const scan = async (from: 'camera' | 'library') => {
    try {
      const photo = await pickPhoto(from);
      if (!photo) return;
      setScanning(from);
      const receipt_path = await uploadPhoto('receipts', business.id, photo);
      const blank = { ...newExpense(business), receipt_path };
      try {
        const read = await readReceipt(receipt_path);
        const seen = /^\d{4}-\d{2}-\d{2}$/.test(read.date ?? '') && read.date! <= today();
        setEntry({
          draft: {
            ...blank, title: read.shop?.slice(0, 200) ?? '', amount: Math.max(0, Math.round((read.total ?? 0) * 100) / 100), happened_on: seen ? read.date! : today(), category: read.category,
            business_share: Math.min(100, Math.max(0, Math.round(read.business_share))), needs_review: read.needs_review || !seen,
          },
          note: 'Filled in by the AI. Check it against the photo before you save.',
        });
      } catch (error) {
        setEntry({ draft: blank, note: `${errorMessage(error)} The photo is attached, so you can fill in the rest yourself.` });
      }
    } catch (error) {
      notify(errorMessage(error));
    } finally {
      setScanning(null);
    }
  };

  return (
    <>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T kind="heading" size={24} style={{ flex: 1 }}>{business.name}</T>
          <IconButton name="edit-2" label={`Edit ${business.name}`} onPress={onEdit} />
        </View>
        {business.about ? <T>{business.about}</T> : null}
        <Chips options={stages} value={business.stage} onChange={(stage) => void act(() => updateBusiness(business.id, { stage }))} />
      </Card>

      <Card tint>
        <T kind="heading">Tax pot</T>
        <View>
          <T kind="title" size={38} accessibilityRole="none">{pounds(pot.pot)}</T>
          <T kind="small">to have put aside, tax year {pot.year.label}</T>
        </View>
        <View>
          <Line label="Earned" amount={pot.income} />
          <Line label="Expenses you may claim" amount={-pot.expenses} />
          <Line label="Taxable profit, estimated" amount={pot.profit} strong />
          <Line label={`Tax on that at ${business.tax_rate}%`} amount={pot.estimate} strong />
          {pot.waiting ? <Line label="Still to be paid to you" amount={pot.waiting} /> : null}
        </View>
        {pot.income ? <T kind="small">At this pace you’ll earn about {pounds(pot.yearIncome)} by {dayLabel(pot.year.to)}, with about {pounds(pot.yearTax)} in tax.</T> : null}
        <Chips label="Put aside from new income" options={taxRates} value={business.tax_rate} onChange={(tax_rate) => void act(() => updateBusiness(business.id, { tax_rate }))} />
        <T kind="small" size={12}>These are estimates, not tax advice. Check with an accountant what you owe and may claim.</T>
      </Card>

      <Board
        left={
          <BoardCard title="To do" icon="check-square" tone="violet">
            <Few items={open} max={6}>{(t) => <Item key={t.id} title={t.title} check={`Complete ${t.title}`} onCheck={() => act(() => setBusinessTaskDone(t.id, true))} />}</Few>
            <QuickAdd label="Add a to-do" onAdd={(title) => act(() => addBusinessTask(business.id, title))} />
            {done.length ? (
              <>
                <Few items={done} max={2}>{(t) => <Item key={t.id} done title={t.title} check={`Reopen ${t.title}`} onCheck={() => act(() => setBusinessTaskDone(t.id, false))} />}</Few>
                <Button small kind="plain" label="Clear done" onPress={() => void act(() => clearBusinessTasks(business.id))} />
              </>
            ) : null}
          </BoardCard>
        }
        right={
          <BoardCard title="Money in" icon="arrow-down-left" tone="periwinkle" addLabel="New income" onAdd={() => setEntry({ draft: newIncome(business) })}>
            <Few items={income} max={5}>
              {(e) => <Item key={e.id} title={e.title} detail={`${pounds(e.amount)}, ${e.paid ? dayLabel(e.happened_on) : 'not paid yet'}`} onPress={() => setEntry({ draft: e })} />}
            </Few>
            {income.length ? null : <Hint>Add what you earn, and the tax pot fills itself.</Hint>}
          </BoardCard>
        }
      />

      <Section title="Receipt vault">
        <Card>
          <View style={styles.actions}>
            <Button small icon="camera" label={scanning === 'camera' ? 'Reading…' : 'Scan a receipt'} busy={scanning === 'camera'} disabled={scanning === 'library'} onPress={() => void scan('camera')} />
            <Button small kind="soft" icon="image" label={scanning === 'library' ? 'Reading…' : 'From photos'} busy={scanning === 'library'} disabled={scanning === 'camera'} onPress={() => void scan('library')} />
            <Button small kind="soft" icon="plus" label="Without receipt" disabled={Boolean(scanning)} onPress={() => setEntry({ draft: newExpense(business) })} />
          </View>
          <AiNote>The photo goes to Anthropic’s AI, which fills in the shop, amount and date for you.</AiNote>
          {pot.toReview ? <T kind="label">{pot.toReview === 1 ? '1 receipt to check' : `${pot.toReview} receipts to check`}</T> : null}
          <Few items={expenses} max={5}>{(e) => <Moving key={e.id}><ExpenseRow entry={e} onPress={() => setEntry({ draft: e })} /></Moving>}</Few>
        </Card>
      </Section>
      {entry ? <EntrySheet initial={entry.draft} note={entry.note} onClose={() => setEntry(null)} /> : null}
    </>
  );
}

function ExpenseRow({ entry, onPress }: { entry: BusinessEntry; onPress: () => void }) {
  const claim = claimable(entry);
  return (
    <View style={styles.expense}>
      <Receipt path={entry.receipt_path} style={styles.thumb} />
      <View style={{ flex: 1 }}>
        <Row title={entry.title} onPress={onPress} right={<T kind="label">{pounds(entry.amount)}</T>}
          detail={[dayLabel(entry.happened_on), expenseCategories.find((c) => c.value === entry.category)?.label, claim < entry.amount ? `claim ${pounds(claim)}` : null, entry.needs_review ? 'to check' : null].filter(Boolean).join(', ')} />
      </View>
    </View>
  );
}

const Line = ({ label, amount, strong }: { label: string; amount: number; strong?: boolean }) => (
  <View style={styles.line}>
    <T kind={strong ? 'label' : 'small'} style={{ flex: 1 }}>{label}</T>
    <T kind="label">{pounds(amount)}</T>
  </View>
);

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingVertical: 3 },
  expense: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  thumb: { width: 44, height: 52 },
});
