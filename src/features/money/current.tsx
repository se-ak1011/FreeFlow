import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useBusinessMoney, useMoney } from '@/features/dashboard/data';
import { useAction } from '@/lib/data';
import { dayLabel, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { pounds } from '@/lib/money';
import { space } from '@/theme';
import { setBalance } from './api';
import { moneyNow, parseBalance } from './now';

export function useMoneyNow() {
  const { relationship } = useCouple();
  return moneyNow({ balance: relationship?.balance ?? null, balance_on: relationship?.balance_on ?? null }, useMoney().data ?? [], useBusinessMoney(), today());
}

/** What there is now, what is still coming in and what still goes out this month. */
export function MoneyNow({ wide }: { wide?: boolean }) {
  const { current, incoming, outgoing } = useMoneyNow();
  const colors = useColors();
  const accent = useAccent();
  const [asking, setAsking] = useState(false);
  const long = current !== null && pounds(current).length > 8;
  return (
    <View style={[{ gap: space.s }, wide && styles.wide]}>
      <Press accessibilityRole="button" accessibilityLabel={current === null ? 'What’s in your account? Fill it in' : `Current: ${pounds(current)}. Change it`} onPress={() => { tick(); setAsking(true); }} style={wide ? styles.part : null}>
        <T kind="small" size={13}>Current</T>
        {current === null ? <T kind="label" size={15} color={accent.strong}>What’s in your account?</T>
          : <T kind="heading" size={long ? 23 : 30} accessibilityRole="none" numberOfLines={1} color={current < 0 ? colors.danger : undefined}>{pounds(current)}</T>}
      </Press>
      <Flow label="Incoming" icon="arrow-down-left" amount={incoming} wide={wide} />
      <Flow label="Outgoing" icon="arrow-up-right" amount={outgoing} wide={wide} />
      {asking ? <BalanceSheet onClose={() => setAsking(false)} /> : null}
    </View>
  );
}

function Flow({ label, icon, amount, wide }: { label: string; icon: 'arrow-down-left' | 'arrow-up-right'; amount: number; wide?: boolean }) {
  const accent = useAccent();
  return (
    <View accessible accessibilityLabel={`${label} this month: ${pounds(amount)}`} style={wide && styles.part}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name={icon} size={14} color={accent.strong} /><T kind="small" size={13}>{label}</T></View>
      <T kind="label" size={17} numberOfLines={1}>{pounds(amount)}</T>
    </View>
  );
}

function BalanceSheet({ onClose }: { onClose: () => void }) {
  const { relationship, partner } = useCouple();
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
