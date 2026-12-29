import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Press } from '@/components/motion';
import { Bare, Button, Icon, T, useAccent, type IconName } from '@/components/ui';
import { CalendarBoard } from '@/features/calendar/page';
import { useCalendar } from '@/features/calendar/use-calendar';
import { NotAllowed } from '@/features/clock/allowed';
import type { Alarm } from '@/features/clock/clock';
import { firstTimer } from '@/features/clock/dial';
import { LiveClock } from '@/features/clock/live';
import { AlarmRow, AlarmSheet, QuickTimers, TimerRow } from '@/features/clock/parts';
import { useClock } from '@/features/clock/store';
import { ShoppingCard, TasksCard } from '@/features/dashboard/household-cards';
import { useLists, useOpenTasks } from '@/features/dashboard/data';
import { today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';

/** What opens over Home for the things someone needs most: everything in sight, nothing to unfold. */

function Part({ icon, title, note, page, action, children }: { icon: IconName; title: string; note?: string; /** Everything about it. */ page?: Href; action?: ReactNode; children: ReactNode }) {
  const accent = useAccent();
  return (
    <View style={{ gap: space.xs }}>
      <Press accessibilityRole={page ? 'button' : 'none'} accessibilityLabel={page ? `Open ${title.toLowerCase()}` : undefined} disabled={!page} onPress={() => { tick(); router.push(page!); }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44 }}>
        <Icon name={icon} size={18} color={accent.strong} />
        <T kind="heading" size={18} style={{ flex: 1 }}>{title}</T>
        {note ? <T kind="small" size={13}>{note}</T> : null}
        {page ? <Icon name="chevron-right" size={17} color={accent.strong} /> : null}
        {action}
      </Press>
      {children}
    </View>
  );
}

/** What is less often needed is a page, one press away. */
const Ways = ({ ways }: { ways: { icon: IconName; label: string; href: Href }[] }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
    {ways.map((w) => <Button key={w.label} small kind="soft" icon={w.icon} label={w.label} onPress={() => { tick(); router.push(w.href); }} />)}
  </View>
);

/** The month, with the week and the year next to it. */
export function CalendarPopup() {
  const [day, setDay] = useState(today());
  const [view, setView] = useState<'week' | 'month' | 'year' | 'pictures'>('month');
  const calendar = useCalendar(day.slice(0, 4));
  return (
    <Bare value={false}>
      <View style={{ gap: space.m }}>
        <CalendarBoard open calendar={calendar} views={['week', 'month', 'year']} view={view} onView={setView} day={day} onDay={setDay} />
        <Ways ways={[{ icon: 'calendar', label: 'Tags and pictures', href: '/calendar' }]} />
      </View>
    </Bare>
  );
}

/** The to-dos and the shopping. */
export function HouseholdPopup() {
  const tasks = useOpenTasks().data?.length;
  const toBuy = (useLists().data ?? []).flatMap((l) => l.shopping_items).filter((i) => !i.purchased_at).length;
  return (
    <View style={{ gap: space.l }}>
      <Part icon="check-square" title="To-dos" note={tasks ? `${tasks} to do` : 'All done'} page="/household/tasks"><Bare value><TasksCard page={null} /></Bare></Part>
      <Part icon="shopping-cart" title="Shopping" note={toBuy ? `${toBuy} to buy` : 'Nothing to buy'} page="/household/shopping"><Bare value><ShoppingCard page={null} /></Bare></Part>
      <Ways ways={[{ icon: 'coffee', label: 'Meals', href: '/household/meals' }, { icon: 'lock', label: 'Locked notes', href: '/locked' }, { icon: 'credit-card', label: 'Wallet', href: '/wallet' }]} />
    </View>
  );
}

/** Timers and alarms, from the clock itself. */
export function ClockPopup() {
  const { alarms, timers } = useClock();
  const [setting, setSetting] = useState(false);
  const [editing, setEditing] = useState<Alarm | 'new' | null>(null);
  return (
    <View style={{ gap: space.l }}>
      <Part icon="watch" title="Timer">
        <LiveClock size={190} bare setting={setting} onSetting={setSetting} />
        {/* The clock shows the first one. */}
        {timers.filter((t) => t !== firstTimer(timers)).map((t) => <TimerRow key={t.id} timer={t} />)}
        {setting ? null : <QuickTimers />}
      </Part>
      <Part icon="bell" title="Alarms" action={<Button small kind="soft" icon="plus" label="New alarm" onPress={() => setEditing('new')} />}>
        <NotAllowed />
        {alarms.length ? alarms.map((a) => <AlarmRow key={a.id} alarm={a} onEdit={() => setEditing(a)} />) : <T kind="small">For waking up, medication or leaving on time.</T>}
      </Part>
      <Ways ways={[{ icon: 'moon', label: 'Sleep and clock styles', href: '/clock' }]} />
      {editing ? <AlarmSheet alarm={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
    </View>
  );
}
