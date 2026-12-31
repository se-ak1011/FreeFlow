import { useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useUrgency } from '@/components/badge';
import { Press } from '@/components/motion';
import { rounded } from '@/components/organic';
import { Icon, T, useLook } from '@/components/ui';
import { useCouple, useMine } from '@/features/account/session';
import { openTodos, TodoSheet } from '@/features/business/todos';
import { canChange } from '@/features/business/whose';
import { useBusinesses, useMoney, useOpenTasks } from '@/features/dashboard/data';
import { saveMark } from '@/features/day/api';
import { toTime } from '@/features/day/plan';
import { asSlot, SlotSheet } from '@/features/day/slot-sheet';
import { useDay } from '@/features/day/use-day';
import { AskPin } from '@/features/locked/lock';
import { unlockMoney, useMoneyOpen, usePounds } from '@/features/locked/money';
import { savePaid } from '@/features/money/api';
import { toPay } from '@/features/money/by-hand';
import { MoneySheet } from '@/features/money/money-sheet';
import { putOff, usePutOff } from '@/features/us/use-nudge';
import { useAction } from '@/lib/data';
import { addDays, daysBetween, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { BusinessTask, MoneyItem, Task } from '@/lib/types';
import { TaskSheet } from './parts';
import { alarmOf, alarmShort, alarmText, type Alarm } from './serious';

/** On Home above the day, whichever way it looks: what costs something when it is late, on one line, so that the clock keeps its size. Ordinary things that are late are never here. */
export function SeriousBanner() {
  const { me, settings } = useCouple();
  const { accents, colors, corner, mode } = useLook();
  const spot = useSpotToday();
  const urgency = useUrgency();
  const tasks = useOpenTasks().data ?? [];
  const businesses = useBusinesses().data ?? [];
  const money = useMoney().data ?? [];
  const { act, busy } = useAction();
  const hidden = usePutOff();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<{ task: Task } | { todo: BusinessTask } | { item: MoneyItem; day: string } | null>(null);
  const [can, pounds] = [useMoneyOpen(), usePounds()];
  const now = today();
  const list = [
    ...tasks.filter((t) => !t.assigned_to || t.assigned_to === me.id).map((task) => ({ id: task.id, title: task.title, due: task.due_on, how: alarmOf(task, now), open: { task }, from: '' })),
    ...(settings.business ? openTodos(businesses.filter((b) => canChange(b, me.id))) : []).map((todo) => ({ id: todo.id, title: todo.title, due: todo.due_on, how: alarmOf(todo, now), open: { todo }, from: todo.business.name })),
    // Only the first of each: the next one comes when that is paid.
    ...(settings.money ? toPay(money, addDays(now, 7)) : []).filter((p, i, every) => (!p.item.paid_by || p.item.paid_by === me.id) && every.findIndex((o) => o.item.id === p.item.id) === i)
      .map(({ item, day }) => ({ id: item.id, title: `Pay ${item.title}`, due: day, how: alarmOf({ title: '', due_on: day, serious: true }, now), open: { item, day }, from: can ? pounds(item.amount) : '' })),
  ].filter((t): t is typeof t & { how: Alarm; due: string } => t.how !== null)
    // What has a few days left can be put away for today, and what has weeks for a week. The rest can't.
    .filter((t) => { const put = hidden?.[t.id]; return t.how === 'now' || t.how === 'late' || (hidden !== null && (!put || (t.how === 'far' ? daysBetween(put, now) >= 7 : put !== now))); })
    .sort((a, b) => a.due.localeCompare(b.due));
  const shown = all ? list : list.slice(0, 1);
  return (
    <>
      {shown.map((t, i) => {
        const { fill, soft, strong } = t.how === 'far' ? { fill: accents.home.rim, soft: colors.surface, strong: accents.home.strong } : urgency(t.how === 'coming' ? 'orange' : 'red');
        const loud = t.how === 'now' || t.how === 'late';
        const ink = loud ? (mode === 'dark' ? '#FFC9C2' : '#FFFFFF') : strong;
        return (
          <Animated.View key={t.id} entering={FadeInDown.duration(250)} exiting={FadeOut.duration(150)} testID="serious" style={[styles.banner, rounded(Math.min(corner, 20)), { borderColor: fill, backgroundColor: loud ? (mode === 'dark' ? '#380F0D' : '#9E231C') : soft }]}>
            <Press accessibilityRole="button" accessibilityLabel={`${t.title}. ${t.from ? `${t.from}: ` : ''}${alarmText(t.due, now)}`} onPress={() => { tick(); setOpen(t.open); }} style={styles.words}>
              <Icon name={t.how === 'far' ? 'flag' : 'alert-triangle'} size={16} color={ink} />
              <T strong size={14.5} color={ink} numberOfLines={1} allowFontScaling={false} style={{ flexShrink: 1 }}>{t.title}</T>
              <T size={13} color={ink} numberOfLines={1} allowFontScaling={false} style={{ flexShrink: 0 }}>{[t.from, alarmShort(t.due, now)].filter(Boolean).join(', ')}</T>
            </Press>
            {'item' in t.open ? (
              <Press accessibilityRole="button" accessibilityLabel={`${t.title}: paid`} disabled={busy} hitSlop={6} onPress={() => void act(() => savePaid(t.id, { paid_until: t.due, paid_on: now })).then((ok) => { if (ok) success(); })} style={[styles.more, { borderColor: ink }]}>
                <T kind="small" strong size={13.5} color={ink}>Paid</T>
              </Press>
            ) : <AddToday id={t.id} title={t.title} ink={ink} spot={spot} />}
            {loud ? null : (
              <Press accessibilityRole="button" accessibilityLabel={t.how === 'far' ? 'Put it away for a week' : 'Put it away until tomorrow'} hitSlop={6} onPress={() => putOff(t.id)} style={{ width: 30, height: 36, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="x" size={16} color={ink} />
              </Press>
            )}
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
      {open && 'item' in open && !can ? <AskPin title={`Pay ${open.item.title}`} onPin={unlockMoney} onClose={() => setOpen(null)} />
        : open && 'item' in open ? <MoneySheet initial={open.item} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/** Today, or tomorrow if it is late, and whether something is on one of them already. */
function useSpotToday() {
  const { relationshipId } = useMine();
  const now = useDay(today());
  const next = useDay(addDays(today(), 1));
  const find = (id: string) => {
    for (const [i, all] of [now, next].entries()) {
      const [slot, loose] = [all.slots.find((s) => s.id === id), all.anytime.find((l) => l.id === id)];
      if (slot || loose) return { slot: slot ?? asSlot(loose!), at: slot ? toTime(slot.from) : null, all, day: addDays(today(), i) };
    }
    return null;
  };
  const late = (now.minute ?? 0) >= 20 * 60;
  const add = (id: string) => saveMark(relationshipId, { day: addDays(today(), late ? 1 : 0), item_id: id, at: null, minutes: null, state: 'today' });
  return { find, add, late };
}

/** Puts a deadline on the day with one tap. After that it says so, and a tap can give it a time. */
function AddToday({ id, title, ink, spot }: { id: string; title: string; ink: string; spot: ReturnType<typeof useSpotToday> }) {
  const { act, busy } = useAction();
  const [open, setOpen] = useState(false);
  const there = spot.find(id);
  const when = there && [there.all.isToday ? (there.at ? '' : 'Today') : 'Tomorrow', there.at].filter(Boolean).join(' ');
  return (
    <>
      <Press accessibilityRole="button" accessibilityLabel={when ? `${title} is on your day: ${when}. Change` : `Add ${title} to ${spot.late ? 'tomorrow' : 'today'}`} disabled={busy} hitSlop={6}
        onPress={() => { tick(); if (there) setOpen(true); else void act(() => spot.add(id)).then((ok) => { if (ok) success(); }); }} style={[styles.more, { flexDirection: 'row', gap: 4, borderColor: ink }]}>
        {when ? <Icon name="check" size={13} color={ink} /> : null}
        <T kind="small" strong size={13.5} color={ink}>{when ?? 'Add'}</T>
      </Press>
      {open && there ? <SlotSheet slot={there.slot} day={there.day} all={there.all} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 38, borderWidth: 1.2, paddingLeft: 12, paddingRight: 5 },
  words: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 36 },
  more: { minWidth: 32, minHeight: 28, paddingHorizontal: 8, borderRadius: 14, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
});
