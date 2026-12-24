import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { BoardCard, Hint, Item, QuickAdd } from '@/components/board';
import { Chips, Field, Segments, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, Progress, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useMoney, usePots, useWishes } from '@/features/dashboard/data';
import { useAction } from '@/lib/data';
import { dayLabel, monthLabel, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { success, tick } from '@/lib/haptics';
import { parseAmount, pounds } from '@/lib/money';
import type { Horizon, Wish } from '@/lib/types';
import { space } from '@/theme';
import { buyWish, deleteWish, saveWish, saveWishBudget, type WishDraft } from './api';
import { leftOver, planWishes, putAside, readyOn, until, type Budget } from './wishes';

const typed = (n: number) => (n ? String(n) : '');
/** Empty is nothing. Null when it isn't an amount. */
const amountOf = (text: string) => (/^[£\s0.,]*$/.test(text) ? 0 : parseAmount(text));

const hints: Record<Horizon, string> = {
  present: 'New shoes, a laptop. Add what it costs and see when you can get it.',
  future: 'A bike, a trip, a sofa. Add what it costs and see when you can get it.',
  generations: 'A house, land, a family car. Add what it costs and see when you’d get there.',
};
const pages: { value: Horizon; label: string }[] = [{ value: 'present', label: 'Now' }, { value: 'future', label: 'Later' }, { value: 'generations', label: 'Long term' }];

/** The day while it is close, only the month after that. */
const when = (day: string, now: string) => (Date.parse(day) - Date.parse(now) < 60 * 86_400_000 ? dayLabel(day) : monthLabel(day.slice(0, 7)));

/** Things you'd like to buy, and when there is money for each. */
export function WishCard({ on }: { on: Horizon }) {
  const colors = useColors();
  const accent = useAccent();
  const { relationship } = useCouple();
  const now = today();
  const free = leftOver(useMoney().data ?? [], usePots().data ?? [], now);
  const wishes = (useWishes().data ?? []).filter((w) => !w.bought_at);
  const [editing, setEditing] = useState<WishDraft | null>(null);
  const [budgeting, setBudgeting] = useState(false);
  const budget = putAside(relationship!.wish_saved, relationship!.wish_saved_on, relationship!.wish_monthly ?? free, now);
  const plan = planWishes(wishes, budget, now).filter((p) => p.wish.horizon === on);
  const blank: WishDraft = { title: '', price: 0, note: '', for_id: null, horizon: on, place: Math.max(0, ...plan.map((p) => p.wish.place + 1)) };
  return (
    <BoardCard title="Wish list" icon="gift" tone="lilac" addLabel="New wish" onAdd={() => setEditing(blank)}>
      {plan.map(({ wish, day, share }) => (
        <View key={wish.id} style={{ gap: space.xs, paddingBottom: space.s }}>
          <Item title={wish.title} onPress={() => setEditing(wish)} end={<><T kind="small" size={13} strong color={colors.ink}>{pounds(wish.price)}</T>{wish.for_id ? <Avatar id={wish.for_id} size={22} /> : null}</>} />
          <Progress done={Math.round(share * 100)} total={100} tone="lilac" label={`${wish.title}: ${Math.round(share * 100)}% there`} />
          <T kind="small" size={13} color={colors.ink}>
            {day === now ? 'You can get it now 🎉' : day ? `${until(day, now).replace(/^./, (c) => c.toUpperCase())}, ${when(day, now)}` : budget.monthly ? 'More than a lifetime at this pace' : 'Choose a monthly amount to see when'}
          </T>
        </View>
      ))}
      {plan.length ? null : <Hint>{hints[on]}</Hint>}
      <QuickAdd label="Add a wish" maxLength={100} onAdd={async (title) => { setEditing({ ...blank, title }); return true; }} />
      {plan.length ? (
        <Press accessibilityRole="button" accessibilityLabel={`Change the money for wishes: ${pounds(budget.monthly)} a month, ${pounds(budget.aside)} put aside`} onPress={() => { tick(); setBudgeting(true); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
          <T kind="small" size={13} color={colors.ink} style={{ flex: 1 }}>
            {relationship!.wish_monthly === null ? `With the ${pounds(budget.monthly)} a month that’s left over` : `With ${pounds(budget.monthly)} a month`}{budget.aside ? ` and ${pounds(budget.aside)} put aside` : ''}
          </T>
          <Icon name="sliders" size={16} color={accent.strong} />
        </Press>
      ) : null}
      {editing ? <WishSheet initial={editing} wishes={wishes} budget={budget} onClose={() => setEditing(null)} /> : null}
      {budgeting ? <BudgetSheet budget={budget} free={free} onClose={() => setBudgeting(false)} /> : null}
    </BoardCard>
  );
}

function WishSheet({ initial, wishes, budget, onClose }: { initial: WishDraft; wishes: Wish[]; budget: Budget; onClose: () => void }) {
  const { people, relationship, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [wish, setWish] = useState(initial);
  const [price, setPrice] = useState(typed(initial.price));
  const now = today();
  const amount = amountOf(price);
  const places = wishes.filter((w) => w.id !== wish.id && w.horizon === wish.horizon).map((w) => w.place);
  const [first, last] = [Math.min(0, ...places.map((p) => p - 1)), Math.max(0, ...places.map((p) => p + 1))];
  // Answers "how long until we can afford it?" while you type.
  const plan = amount ? planWishes([...wishes.filter((w) => w.id !== wish.id), { ...wish, id: 'this', price: amount, bought_at: null }], budget, now).find((p) => p.wish.id === 'this')! : null;
  const answer = !plan ? null : plan.day === now ? 'You can get it now 🎉'
    : plan.day ? `You can afford it ${until(plan.day, now)}: ${when(plan.day, now)}.${plan.first && plan.first < plan.day ? ` If it came first: ${until(plan.first, now)}.` : ''}`
    : budget.monthly ? 'At this pace it takes more than sixty years.' : 'There is nothing left over for it yet. Fill in what comes in and goes out under Present, or choose a monthly amount.';
  const done = async (change: () => Promise<unknown>) => { if (await act(change)) { success(); onClose(); } };
  const save = () => done(async () => {
    // From here on the months count.
    if (!relationship!.wish_saved_on) await saveWishBudget(relationshipId, { wish_saved_on: now });
    await saveWish(relationshipId, { ...wish, title: wish.title.trim(), note: wish.note.trim(), price: amount! });
  });
  return (
    <Sheet title={wish.id ? 'Edit wish' : 'New wish'} onClose={onClose}>
      <Field label="What would you like?" placeholder="A new bike" value={wish.title} onChangeText={(title) => setWish({ ...wish, title })} maxLength={100} />
      <Field label="What does it cost, £" placeholder="350" keyboardType="decimal-pad" value={price} onChangeText={setPrice} maxLength={13} autoFocus={Boolean(initial.title) && !initial.id} />
      {answer ? <T strong accessibilityLiveRegion="polite">{answer}</T> : null}
      <Segments label="When would you like it?" options={pages} value={wish.horizon} onChange={(horizon) => setWish({ ...wish, horizon, place: horizon === initial.horizon ? initial.place : Math.max(0, ...wishes.filter((w) => w.id !== wish.id && w.horizon === horizon).map((w) => w.place + 1)) })} />
      {places.length ? (
        <Segments label="Among those" options={[{ value: 'first', label: 'First' }, ...(wish.id && wish.horizon === initial.horizon && initial.place !== first && initial.place !== last ? [{ value: 'keep', label: 'Where it is' }] : []), { value: 'last', label: 'After the rest' }]}
          value={wish.place === first ? 'first' : wish.place === last ? 'last' : wish.place <= Math.min(...places) ? 'first' : wish.place >= Math.max(...places) ? 'last' : 'keep'}
          onChange={(v) => setWish({ ...wish, place: v === 'first' ? first : v === 'last' ? last : initial.place })} />
      ) : null}
      <Chips label="Who is it for?" options={[{ value: null as string | null, label: 'Both of us' }, ...people.slice(1)]} value={wish.for_id} onChange={(for_id) => setWish({ ...wish, for_id })} />
      <Field label="Details (optional)" placeholder="Size, colour, where you saw it" value={wish.note} onChangeText={(note) => setWish({ ...wish, note })} maxLength={500} />
      <Button label="Save" busy={busy} disabled={!wish.title.trim() || !amount} onPress={() => void save()} />
      {wish.id ? (
        <>
          <Button kind="soft" icon="check" label="We got it" onPress={() => confirm('Got it?', `${pounds(initial.price)} comes off what you put aside for wishes.`, 'We got it', () => void done(() => buyWish(wish.id!, budget)))} />
          <Button kind="danger" label="Delete" onPress={() => confirm('Delete this wish?', 'It will be removed for both of you.', 'Delete', () => void done(() => deleteWish(wish.id!)))} />
        </>
      ) : null}
    </Sheet>
  );
}

function BudgetSheet({ budget, free, onClose }: { budget: Budget; free: number; onClose: () => void }) {
  const { relationship, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [own, setOwn] = useState(relationship!.wish_monthly !== null);
  const [monthly, setMonthly] = useState(typed(relationship!.wish_monthly ?? free));
  const [aside, setAside] = useState(typed(budget.aside));
  const [m, a] = [amountOf(monthly), amountOf(aside)];
  const soon = readyOn(100, { monthly: own ? m ?? 0 : free, aside: 0, on: today() }, today());
  const save = async () => {
    // Only a new amount starts the count again: otherwise this month's part would be lost.
    if (await act(() => saveWishBudget(relationshipId, { wish_monthly: own ? m! : null, wish_saved: a!, wish_saved_on: a === budget.aside ? budget.on : today() }))) onClose();
  };
  return (
    <Sheet title="Money for wishes" onClose={onClose}>
      <Segments label="Each month" options={[{ value: false, label: 'What’s left over' }, { value: true, label: 'Our own amount' }]} value={own} onChange={setOwn} />
      {own ? <Field label="Each month, £" placeholder="50" keyboardType="decimal-pad" value={monthly} onChangeText={setMonthly} maxLength={11} />
        : <T kind="small">{free ? `${pounds(free)} in an average month: what comes in, minus what goes out and what you save.` : 'Nothing is left over right now, going by what is filled in under Present.'}</T>}
      <Field label="Put aside so far, £" placeholder="0" keyboardType="decimal-pad" value={aside} onChangeText={setAside} maxLength={11} hint="The monthly amount is added by itself. Correct it here if it went differently." />
      {soon ? null : <T kind="small">With nothing coming in each month, only what you put aside counts.</T>}
      <Button label="Save" busy={busy} disabled={a === null || (own && m === null)} onPress={() => void save()} />
    </Sheet>
  );
}
