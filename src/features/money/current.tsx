import { useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { useBusinessMoney, useMoney } from '@/features/dashboard/data';
import { useAction } from '@/lib/data';
import { addDays, dayLabel, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { pounds } from '@/lib/money';
import { space } from '@/theme';
import { setBalance } from './api';
import { moneyNow, parseBalance } from './now';
import { toPay } from './by-hand';
import { paymentsBetween, type Payment } from './schedule';

export function useMoneyNow() {
  const { relationship } = useMine();
  return moneyNow({ balance: relationship?.balance ?? null, balance_on: relationship?.balance_on ?? null }, useMoney().data ?? [], useBusinessMoney(), today());
}

/** On the Money page: what there is now, and what is still incoming and outgoing this month. */
export function MoneyNow() {
  const { incoming, outgoing } = useMoneyNow();
  return (
    <View style={{ gap: space.m }}>
      <Current />
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <Flow label="Incoming" icon="arrow-down-left" amount={incoming} />
        <Flow label="Outgoing" icon="arrow-up-right" amount={outgoing} />
      </View>
    </View>
  );
}

/** The next bills, from tomorrow on: what is planned for today counts as paid. What someone pays themselves is there until they did. */
export function useNextBills() {
  const items = useMoney().data ?? [];
  const to = addDays(today(), 31);
  return [...paymentsBetween(items.filter((i) => i.direction === 'out' && !i.by_hand), addDays(today(), 1), to), ...toPay(items, to)].sort((a, b) => a.day.localeCompare(b.day));
}
const whenOf = ({ item, day }: Payment) => (item.by_hand ? `${day < today() ? 'Was due ' : ''}${day < today() ? dayLabel(day).replace(/^(Yes)/, 'yes') : dayLabel(day)}, to pay yourself` : dayLabel(day));

/** On Home: what there is now, and which bills come next. */
export function MoneySoon({ wide, max = 3 }: { wide?: boolean; max?: number }) {
  const colors = useColors();
  const bills = useNextBills().slice(0, max);
  return (
    <View style={wide ? styles.wide : { gap: space.s }}>
      <Current style={wide ? styles.part : undefined} />
      <View style={[{ gap: 6 }, wide && { flexGrow: 1, flexBasis: '50%' }]}>
        <T kind="small" size={13}>Coming soon</T>
        {bills.map(({ item, day }) => (
          <View key={item.id + day} accessible accessibilityLabel={`${item.title}, ${pounds(item.amount)}, ${whenOf({ item, day })}`}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <T kind="label" size={14} numberOfLines={1} style={{ flex: 1 }}>{item.title}</T>
              <T kind="label" size={14}>{pounds(item.amount)}</T>
            </View>
            <T kind="small" size={12} strong={item.by_hand} color={item.by_hand && day <= today() ? colors.danger : undefined}>{whenOf({ item, day })}</T>
          </View>
        ))}
        {bills.length ? null : <T kind="small" size={13}>No bills in the next month.</T>}
      </View>
    </View>
  );
}

function Current({ style }: { style?: ViewStyle }) {
  const { current } = useMoneyNow();
  const colors = useColors();
  const accent = useAccent();
  const [asking, setAsking] = useState(false);
  const long = current !== null && pounds(current).length > 8;
  return (
    <>
      <Press accessibilityRole="button" accessibilityLabel={current === null ? 'What’s in your account? Fill it in' : `Current: ${pounds(current)}. Change it`} onPress={() => { tick(); setAsking(true); }} style={style}>
        <T kind="small" size={13}>Current</T>
        {current === null ? <T kind="label" size={15} color={accent.strong}>What’s in your account?</T>
          : <T kind="heading" size={long ? 23 : 30} accessibilityRole="none" numberOfLines={1} color={current < 0 ? colors.danger : undefined}>{pounds(current)}</T>}
      </Press>
      {asking ? <BalanceSheet onClose={() => setAsking(false)} /> : null}
    </>
  );
}

function Flow({ label, icon, amount }: { label: string; icon: 'arrow-down-left' | 'arrow-up-right'; amount: number }) {
  const accent = useAccent();
  return (
    <View accessible accessibilityLabel={`${label} this month: ${pounds(amount)}`} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name={icon} size={14} color={accent.strong} /><T kind="small" size={13}>{label}</T></View>
      <T kind="label" size={17} numberOfLines={1}>{pounds(amount)}</T>
    </View>
  );
}

function BalanceSheet({ onClose }: { onClose: () => void }) {
  const { relationship, partner } = useMine();
  const { current, moved } = useMoneyNow();
  const { act, busy } = useAction();
  const [text, setText] = useState(current === null ? '' : String(current));
  const value = parseBalance(text);
  const save = async () => { if (await act(() => setBalance(relationship!.id, value!, today()))) { success(); onClose(); } };
  return (
    <Sheet title="What’s in your account?" onClose={onClose}>
      <T>Type what your bank shows now. From then on it moves along by itself with the income and bills you have planned.</T>
      <Field label="In the account, in pounds" value={text} onChangeText={setText} keyboardType="numbers-and-punctuation" maxLength={14} placeholder="1240" autoFocus />
      {relationship?.balance_on ? <T kind="small">{`Last filled in ${dayLabel(relationship.balance_on).toLowerCase().replace(/\b(mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/g, (w) => w[0].toUpperCase() + w.slice(1))}: ${pounds(relationship.balance!)}.${moved ? ' What was planned since is counted in.' : ''}`}</T> : null}
      <T kind="small">{`${partner ? `${partner.display_name} sees this too. ` : ''}Incoming and Outgoing are what is still to come this month.`}</T>
      <Button label="Save" busy={busy} disabled={value === null} onPress={() => void save()} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wide: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.m },
  part: { flexGrow: 1, minWidth: '26%' },
});
