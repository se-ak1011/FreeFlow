import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useUrgency } from '@/components/badge';
import { Press } from '@/components/motion';
import { rounded } from '@/components/organic';
import { Icon, IconButton, T, useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { openTodos, TodoSheet } from '@/features/business/todos';
import { canChange } from '@/features/business/whose';
import { useBusinesses, useMoney, useOpenTasks } from '@/features/dashboard/data';
import { savePaid } from '@/features/money/api';
import { toPay } from '@/features/money/by-hand';
import { MoneySheet } from '@/features/money/money-sheet';
import { putOff, usePutOff } from '@/features/us/use-nudge';
import { useAction } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { pounds } from '@/lib/money';
import type { BusinessTask, MoneyItem, Task } from '@/lib/types';
import { space } from '@/theme';
import { TaskSheet } from './parts';
import { alarmOf, alarmText, type Alarm } from './serious';

/** On Home right under the day, whichever way it looks: what costs something when it is late. Ordinary things that are late are never here. */
export function SeriousBanner() {
  const { me, settings } = useCouple();
  const { corner, mode } = useLook();
  const urgency = useUrgency();
  const tasks = useOpenTasks().data ?? [];
  const businesses = useBusinesses().data ?? [];
  const money = useMoney().data ?? [];
  const { act, busy } = useAction();
  const hidden = usePutOff();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<{ task: Task } | { todo: BusinessTask } | { item: MoneyItem; day: string } | null>(null);
  const now = today();
  const list = [
    ...tasks.filter((t) => !t.assigned_to || t.assigned_to === me.id).map((task) => ({ id: task.id, title: task.title, due: task.due_on, how: alarmOf(task, now), open: { task }, from: '' })),
    ...(settings.business ? openTodos(businesses.filter((b) => canChange(b, me.id))) : []).map((todo) => ({ id: todo.id, title: todo.title, due: todo.due_on, how: alarmOf(todo, now), open: { todo }, from: todo.business.name })),
    // Only the first of each: the next one comes when that is paid.
    ...(settings.money ? toPay(money, addDays(now, 7)) : []).filter((p, i, every) => (!p.item.paid_by || p.item.paid_by === me.id) && every.findIndex((o) => o.item.id === p.item.id) === i)
      .map(({ item, day }) => ({ id: item.id, title: `Pay ${item.title}`, due: day, how: alarmOf({ title: '', due_on: day, serious: true }, now), open: { item, day }, from: pounds(item.amount) })),
  ].filter((t): t is typeof t & { how: Alarm; due: string } => t.how !== null)
    // What has a few days left can be put away for today. The rest can't.
    .filter((t) => t.how !== 'coming' || (hidden !== null && hidden[t.id] !== now))
    .sort((a, b) => a.due.localeCompare(b.due));
  const shown = all ? list : list.slice(0, 1);
  return (
    <>
      {shown.map((t, i) => {
        const { fill, soft, strong } = urgency(t.how === 'coming' ? 'orange' : 'red');
        const loud = t.how !== 'coming';
        const ink = loud ? (mode === 'dark' ? '#FFC9C2' : '#FFFFFF') : strong;
        return (
          <Animated.View key={t.id} entering={FadeInDown.duration(250)} exiting={FadeOut.duration(150)} testID="serious" style={[styles.banner, rounded(corner), { borderColor: fill, backgroundColor: loud ? (mode === 'dark' ? '#380F0D' : '#9E231C') : soft }]}>
            <Press accessibilityRole="button" accessibilityLabel={`${t.title}. ${alarmText(t.due, now)}`} onPress={() => { tick(); setOpen(t.open); }} style={styles.words}>
              <Icon name="alert-triangle" size={loud ? 26 : 20} color={ink} />
              <View style={{ flex: 1 }}>
                <T kind="heading" size={loud ? 20 : 17} color={ink} accessibilityRole="none" numberOfLines={2} style={{ lineHeight: loud ? 24 : 21 }}>{t.title}</T>
                <T kind="small" size={13.5} color={ink}>{`${t.from ? `${t.from}: ` : ''}${alarmText(t.due, now)}`}</T>
              </View>
              {loud && !('item' in t.open) ? <Icon name="chevron-right" size={20} color={ink} /> : null}
            </Press>
            {'item' in t.open ? (
              <Press accessibilityRole="button" accessibilityLabel={`${t.title}: paid`} disabled={busy} hitSlop={6} onPress={() => void act(() => savePaid(t.id, { paid_until: t.due, paid_on: now })).then((ok) => { if (ok) success(); })} style={[styles.more, { borderColor: ink }]}>
                <T kind="small" strong size={13.5} color={ink}>Paid</T>
              </Press>
            ) : null}
            {loud ? null : <IconButton name="x" label="Put it away until tomorrow" color={ink} onPress={() => putOff(t.id)} />}
            {i === 0 && list.length > 1 ? (
              <Press accessibilityRole="button" accessibilityLabel={all ? 'Show only the first' : `Show ${list.length - 1} more that can’t wait`} aria-expanded={all} hitSlop={8} onPress={() => { tick(); setAll(!all); }} style={[styles.more, { borderColor: ink }]}>
                <T kind="small" strong size={13} color={ink}>{all ? 'Less' : `+${list.length - 1}`}</T>
              </Press>
            ) : null}
          </Animated.View>
        );
      })}
      {open && 'task' in open ? <TaskSheet initial={open.task} onClose={() => setOpen(null)} /> : null}
      {open && 'todo' in open ? <TodoSheet initial={open.todo} onClose={() => setOpen(null)} /> : null}
      {open && 'item' in open ? <MoneySheet initial={open.item} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.s, borderWidth: 1.5, paddingHorizontal: space.m },
  words: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 56, paddingVertical: 6 },
  more: { minWidth: 36, minHeight: 32, paddingHorizontal: 8, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
