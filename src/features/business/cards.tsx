import { todoUrgency } from './limits';
import { use, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlowNote } from '@/components/ai';
import { UrgencyDot } from '@/components/badge';
import { AddsBelow, BoardCard, Few, Hint, Item, QuickAdd, useWayIn } from '@/components/board';
import { Chips } from '@/components/forms';
import { Moving } from '@/components/motion';
import { Cells } from '@/components/cells';
import { Brief, Button, Card, IconButton, Row, Section, T } from '@/components/ui';
import { useQuickTodo } from '@/features/add/quick';
import { useBusinesses } from '@/features/dashboard/data';
import { readReceipt } from '@/features/ai/api';
import { useAction } from '@/lib/data';
import { dayLabel, today } from '@/lib/dates';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { usePounds } from '@/features/locked/money';
import { pounds, sum } from '@/lib/money';
import { pickPhoto, uploadPhoto } from '@/lib/photos';
import type { Business, BusinessEntry } from '@/lib/types';
import { space } from '@/theme';
import { SnapSheet } from '@/features/snap/sheet';
import { clearBusinessTasks, updateBusiness, type EntryDraft, type TodoDraft } from './api';
import { expenseCategories, stages, taxRates } from './content';
import { Logo } from './logo';
import { OnlyThey } from './look-sheet';
import { useOwnerOf } from './whose';
import { BusinessSheet, EntrySheet, newExpense, newIncome, Receipt } from './sheets';
import { claimable, taxPot } from './tax';
import { newTodo, openTodos, TodoLine, TodoSheet, tickTodo } from './todos';

/** Which business the page is about. */
export function Picker({ list, business, choose }: { list: Business[]; business?: Business; choose: (id: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const owner = useOwnerOf()(business?.id);
  return (
    <Card style={business ? { padding: space.m } : undefined}>
      {business ? null : (
        <>
          <T kind="heading">What are you dreaming up?</T>
          <T>Give each business idea its own place, with to-dos, a tax pot and a vault for receipts.</T>
        </>
      )}
      {list.length > 1 ? <Chips options={list.map((b) => {
        const first = openTodos([b])[0];
        return { value: b.id, label: b.name, picture: b.logo_path || first ? <>{first ? <UrgencyDot value={first.urgency} size={10} /> : null}<Logo business={b} size={24} /></> : null };
      })} value={business!.id} onChange={choose} /> : null}
      <View style={styles.actions}>
        {business && !owner ? <Button small premium icon="camera" label="Snap it" name={`Snap something for ${business.name}`} onPress={() => setSnapping(true)} /> : null}
        <Button small={Boolean(business)} kind={business ? 'soft' : 'solid'} icon="plus" label={business ? 'New business idea' : 'Add your first idea'} onPress={() => setAdding(true)} />
      </View>
      {snapping ? <SnapSheet here={business?.id} onClose={() => setSnapping(false)} /> : null}
      {adding ? <BusinessSheet onClose={() => setAdding(false)} onSaved={choose} /> : null}
    </Card>
  );
}

export function AboutCard({ business }: { business: Business }) {
  const { act } = useAction();
  const [editing, setEditing] = useState(false);
  const owner = useOwnerOf()(business.id);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <Logo business={business} size={52} />
        <T kind="heading" size={24} style={{ flex: 1 }}>{business.name}</T>
        {owner ? null : <IconButton name="edit-2" label={`Edit ${business.name}`} onPress={() => setEditing(true)} />}
      </View>
      {business.about ? <T>{business.about}</T> : null}
      {owner ? <><T kind="small">{stages.find((s) => s.value === business.stage)?.label}</T><OnlyThey owner={owner} /></> : <Chips options={stages} value={business.stage} onChange={(stage) => void act(() => updateBusiness(business.id, { stage }))} />}
      {editing ? <BusinessSheet business={business} onClose={() => setEditing(false)} onSaved={() => {}} /> : null}
    </Card>
  );
}

export function TodosCard({ business }: { business: Business }) {
  const adds = !use(AddsBelow);
  const { act } = useAction();
  const [todo, setTodo] = useState<TodoDraft | null>(null);
  const owner = useOwnerOf()(business.id);
  const quick = useQuickTodo(business);
  const open = openTodos([{ ...business, stage: 'running' }]);
  const done = business.business_tasks.filter((t) => t.completed_at);
  return (
    <BoardCard title="To do" icon="check-square" tone="violet" addsInside urgent={!owner && open.some((t) => todoUrgency(t) === 'red')} addLabel="New to-do" onAdd={owner ? undefined : () => setTodo(newTodo(business.id))}>
      <Few items={open} max={6}>{(t) => <TodoLine key={t.id} todo={t} onPress={() => setTodo(t)} />}</Few>
      {owner ? open.length ? null : <Hint>Nothing left to do.</Hint> : adds ? <QuickAdd label="Add a to-do" onAdd={quick} /> : null}
      {done.length ? (
        <>
          <Few items={done} max={2}>{(t) => <Item key={t.id} done title={t.title} check={`Reopen ${t.title}`} onCheck={owner ? undefined : () => tickTodo(t.id, false)} />}</Few>
          {owner ? null : <Button small kind="plain" label="Clear done" onPress={() => void act(() => clearBusinessTasks(business.id))} />}
        </>
      ) : null}
      {todo ? <TodoSheet initial={todo} onClose={() => setTodo(null)} /> : null}
    </BoardCard>
  );
}

export function IncomeCard({ business }: { business: Business }) {
  const owner = useOwnerOf()(business.id);
  const income = business.business_entries.filter((e) => e.direction === 'in');
  const [entry, setEntry] = useState<EntryDraft | null>(null);
  return (
    <BoardCard title="Incoming" icon="arrow-down-left" tone="periwinkle" addLabel="New income" onAdd={owner ? undefined : () => setEntry(newIncome(business))}>
      <Few items={income} max={5}>
        {(e) => <Item key={e.id} title={e.title} detail={`${pounds(e.amount)}, ${e.paid ? dayLabel(e.happened_on) : 'not paid yet'}`} onPress={() => setEntry(e)} />}
      </Few>
      {income.length ? null : <Hint>{owner ? 'Nothing yet.' : 'Add what you earn, and the tax pot fills itself.'}</Hint>}
      {entry ? <EntrySheet initial={entry} onClose={() => setEntry(null)} /> : null}
    </BoardCard>
  );
}

export function TaxCard({ business }: { business: Business }) {
  const { act } = useAction();
  const brief = use(Brief);
  const owner = useOwnerOf()(business.id);
  const pot = taxPot(business.business_entries, business.tax_rate);
  return (
    <Card tint>
      {brief ? null : <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <Logo business={business} size={34} />
        <T kind="heading" style={{ flex: 1 }}>{`Tax pot for ${business.name}`}</T>
      </View>}
      <View>
        <T kind="title" size={38} accessibilityRole="none">{pounds(pot.pot)}</T>
        <T kind="small">to have put aside, tax year {pot.year.label}</T>
      </View>
      {brief ? null : <View>
        <Line label="Earned" amount={pot.income} />
        <Line label="Expenses you may claim" amount={-pot.expenses} />
        <Line label="Taxable profit, estimated" amount={pot.profit} strong />
        <Line label={`Tax on that at ${business.tax_rate}%`} amount={pot.estimate} strong />
        {pot.waiting ? <Line label="Still to be paid to you" amount={pot.waiting} /> : null}
      </View>}
      {pot.income && !brief ? <T kind="small">At this pace you’ll earn about {pounds(pot.yearIncome)} by {dayLabel(pot.year.to)}, with about {pounds(pot.yearTax)} in tax.</T> : null}
      {owner ? <OnlyThey owner={owner} /> : <Chips label="Put aside from new income" options={taxRates} value={business.tax_rate} onChange={(tax_rate) => void act(() => updateBusiness(business.id, { tax_rate }))} />}
      <T kind="small" size={12}>These are estimates, not tax advice. Check with an accountant what you owe and may claim.</T>
    </Card>
  );
}

export function ReceiptsCard({ business }: { business: Business }) {
  const brief = use(Brief);
  const [entry, setEntry] = useState<{ draft: EntryDraft; note?: string } | null>(null);
  const [scanning, setScanning] = useState<'camera' | 'library' | null>(null);
  const owner = useOwnerOf()(business.id);
  const expenses = business.business_entries.filter((e) => e.direction === 'out');
  const { toReview } = taxPot(business.business_entries, business.tax_rate);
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
          note: 'Filled in by Flow. Check it against the photo before you save.',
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
  const sheet = entry ? <EntrySheet initial={entry.draft} note={entry.note} onClose={() => setEntry(null)} /> : null;
  if (brief) {
    return (
      <View style={{ gap: space.m }}>
        {owner ? null : <Cells of={[
          { icon: 'camera', label: scanning === 'camera' ? 'Reading…' : 'Scan', name: 'Scan a receipt', premium: true, busy: Boolean(scanning), onPress: () => void scan('camera') },
          { icon: 'image', label: scanning === 'library' ? 'Reading…' : 'Photo', name: 'A receipt from your photos', premium: true, busy: Boolean(scanning), onPress: () => void scan('library') },
          { icon: 'plus', label: 'Type it', name: 'An expense without a receipt', busy: Boolean(scanning), onPress: () => setEntry({ draft: newExpense(business) }) },
        ]} />}
        {toReview ? <T kind="label">{toReview === 1 ? '1 receipt to check' : `${toReview} receipts to check`}</T> : null}
        <View>{[...expenses].sort((a, b) => Number(b.needs_review) - Number(a.needs_review)).slice(0, 3).map((e) => <Moving key={e.id}><ExpenseRow entry={e} onPress={() => setEntry({ draft: e })} /></Moving>)}</View>
        {sheet}
      </View>
    );
  }
  return (
    <Section title="Receipt vault">
      <Card>
        {owner ? expenses.length ? null : <Hint>Nothing yet.</Hint> : <><View style={styles.actions}>
          <Button small premium icon="camera" label={scanning === 'camera' ? 'Reading…' : 'Scan a receipt'} busy={scanning === 'camera'} disabled={scanning === 'library'} onPress={() => void scan('camera')} />
          <Button small premium kind="soft" icon="image" label={scanning === 'library' ? 'Reading…' : 'From photos'} busy={scanning === 'library'} disabled={scanning === 'camera'} onPress={() => void scan('library')} />
          <Button small kind="soft" icon="plus" label="Without receipt" disabled={Boolean(scanning)} onPress={() => setEntry({ draft: newExpense(business) })} />
        </View>
        <FlowNote>The photo goes to Flow, which fills in the shop, amount and date for you.</FlowNote></>}
        {toReview ? <T kind="label">{toReview === 1 ? '1 receipt to check' : `${toReview} receipts to check`}</T> : null}
        <Few items={expenses} max={5}>{(e) => <Moving key={e.id}><ExpenseRow entry={e} onPress={() => setEntry({ draft: e })} /></Moving>}</Few>
      </Card>
      {sheet}
    </Section>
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

/** On the home dashboard: what is left to do in every business, and what is in their tax pots together. */
export function AllTodosCard() {
  const list = useBusinesses().data ?? [];
  const quick = useQuickTodo(list[0]);
  const ownerOf = useOwnerOf();
  const [todo, setTodo] = useState<TodoDraft | null>(null);
  const pots = list.map((b) => taxPot(b.business_entries, b.tax_rate));
  const pot = sum(pots.map((p) => p.pot));
  const tax = useWayIn('/tax');
  const toReview = sum(pots.map((p) => p.toReview));
  const amount = usePounds();
  const open = openTodos(list);
  return (
    <BoardCard title="Business" icon="briefcase" tone="aubergine" href="/business" urgent={open.some((t) => t.urgency === 'red' && !ownerOf(t.business_id))}>
      <Few items={open}>{(t) => <TodoLine key={t.id} todo={t} business={list.length > 1 ? t.business : undefined} onPress={() => setTodo(t)} />}</Few>
      {list.length === 1 && !ownerOf(list[0].id) ? <QuickAdd label={`Add for ${list[0].name}`} onAdd={quick} />
        : open.length ? null : <Hint>{list.length ? 'Nothing left to do.' : 'Add your first business idea.'}</Hint>}
      {pot || toReview ? <Item title={`${amount(pot)} in the tax pot`} detail={toReview ? (toReview === 1 ? '1 receipt to check' : `${toReview} receipts to check`) : undefined} onPress={tax.go} /> : null}
      {tax.all}
      {todo ? <TodoSheet initial={todo} onClose={() => setTodo(null)} /> : null}
    </BoardCard>
  );
}
