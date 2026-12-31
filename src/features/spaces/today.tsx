import { router } from 'expo-router';
import { use, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Chips, Field, Sheet, TimeField } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Card, Checkbox, Icon, IconButton, T, useAccent, useLook } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { saveMark, saveRoutine } from '@/features/day/api';
import { Asked } from '@/features/day/asked';
import { LeftList, useLeft } from '@/features/day/left';
import { Fit, OnClock, useOnClock } from '@/features/day/now';
import { toTime, type Loose, type Slot } from '@/features/day/plan';
import { ticks } from '@/features/day/rings';
import { asSlot, SlotSheet, useTickSlot } from '@/features/day/slot-sheet';
import { comesBack, nth, weekdays, type Often } from '@/features/day/routine';
import { useDay } from '@/features/day/use-day';
import { saveTask } from '@/features/home/api';
import { onDayOnly } from '@/features/home/limits';
import { newTask } from '@/features/home/parts';
import { useChildren } from '@/features/kids/api';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { Over, type Opened } from './panel';
import { Part, Ways } from './part';

/** Opens today over Home, from wherever on it. */
export function useOpenToday() {
  const over = use(Over);
  const { accents } = useLook();
  return () => { tick(); over(todayOf(accents.home)); };
}
const todayOf = (accent: Opened['accent']): Opened => ({ id: 'day', title: 'Today', icon: 'list', accent, node: <TodayPopup />, aim: { kind: 'todo', only: ['todo', 'event'], day: today(), on: true } });

/** The schedule and the to-dos, apart: what has its time and comes back, and what only has to be done. */
export function TodayPopup() {
  const accent = useAccent();
  const { me, relationshipId } = useMine();
  const all = useDay(today());
  const tickSlot = useTickSlot(today(), all);
  const children = useChildren().data ?? [];
  const { act, busy } = useAction();
  const left = useLeft();
  const onClock = useOnClock(all);
  const [open, setOpen] = useState<Slot | null>(null);
  const [adding, setAdding] = useState(false);
  const now = all.minute ?? 0;
  const own = (s: { person?: string | null }) => !s.person || s.person === me.id;
  const regular = all.anytime.filter((l) => l.kind === 'routine');
  const [todos, whenever] = [all.anytime, all.later].map((list) => list.filter((l) => l.kind === 'task'));
  const done = all.slots.filter((s) => s.done).length;
  const mine = all.slots.filter(ticks).length;
  const look = (s: Slot) => { const known = all.entries.get(s.id); tick(); if (known) known.open(); else setOpen(s); };
  const fit = (l: Loose, more?: { end: React.ReactNode }) => <Fit key={l.id} item={l} onDone={own(l) ? () => void tickSlot({ ...l, done: false }) : undefined} onOpen={() => { tick(); setOpen(asSlot(l)); }} {...more} />;
  const nowAt = all.slots.findIndex((s) => s.from > now);
  return (
    <View style={{ gap: space.l }}>
      {all.asked.length ? <Card style={{ gap: space.l }}>{all.asked.map((w) => <Asked key={w.id} want={w} items={children} slots={all.slots} after={now} />)}</Card> : null}
      {left.items.length ? <Part icon="rotate-ccw" title="Yesterday" note="Still open"><LeftList of={left} /></Part> : null}
      <Part icon="clock" title="Schedule" note={mine ? `${done} of ${mine} done` : undefined} action={<Button small kind="soft" icon="plus" label="Add" name="Add to your schedule" onPress={() => { tick(); setAdding(true); }} />}>
        <Ways ways={[{ icon: 'repeat', label: 'What repeats', href: '/routine' }, { icon: 'align-left', label: 'Hour by hour', href: '/day' }]} />
        <View testID="schedule" style={{ paddingTop: space.s }}>
          {all.allDay.map((e) => <Line key={e.key} time="All day" title={e.title} onOpen={e.open} />)}
          {all.slots.map((s, i) => (
            <View key={s.id}>
              {i === nowAt ? <Now at={now} /> : null}
              <Line time={toTime(s.from)} title={s.title} done={s.done} over={!ticks(s) && s.to <= now} waits={ticks(s) && !s.done && s.to <= now}
                who={s.child ? children.find((c) => c.id === s.child)?.name : s.forKids && children.length ? 'The kids' : undefined}
                onOpen={() => look(s)} onTick={ticks(s) && own(s) ? () => void tickSlot(s) : undefined} />
            </View>
          ))}
          {nowAt < 0 && all.slots.length ? <Now at={now} /> : null}
          {regular.map((l) => <Line key={l.id} time="Any time" title={l.title} onOpen={() => { tick(); setOpen(asSlot(l)); }} onTick={own(l) ? () => void tickSlot({ ...l, done: false }) : undefined} />)}
          {all.slots.length || regular.length || all.allDay.length ? null : <T kind="small">Nothing yet. Add your meals and whatever else repeats once, and they come back every day.</T>}
        </View>
      </Part>
      <Part icon="check-square" title="To-dos" note={todos.length ? `${todos.length} for today` : undefined} page="/household/tasks">
        <View testID="todos">
          {todos.map((l) => fit(l, own(l) ? { end: <OnClock item={l} onPress={onClock} /> } : undefined))}
          {todos.length ? null : <T kind="small">{whenever.length ? 'Nothing for today. These can wait.' : 'Nothing to do. Type one below.'}</T>}
        </View>
        {whenever.length ? (
          <View>
            <T kind="small" style={{ paddingTop: space.s }}>{`${todos.length ? 'Whenever you like: ' : ''}+ is for today, the clock gives it the next free time.`}</T>
            {whenever.slice(0, 6).map((l) => fit(l, { end: <><IconButton name="plus" label={`Put ${l.title} on today`} color={accent.strong} onPress={() => { if (!busy) void act(() => saveMark(relationshipId, { day: today(), item_id: l.id, at: null, state: 'today' })); }} />{own(l) ? <OnClock item={l} onPress={onClock} /> : null}</> }))}
            {whenever.length > 6 ? <Button small kind="plain" label={`All ${whenever.length + todos.length} to-dos`} onPress={() => { tick(); router.push('/household/tasks'); }} /> : null}
          </View>
        ) : null}
      </Part>
      {open ? <SlotSheet key={open.id} slot={open} day={today()} all={all} onClose={() => setOpen(null)} /> : null}
      {adding ? <AddToSchedule now={now} onClose={() => setAdding(false)} /> : null}
      {all.sheets}
    </View>
  );
}

function Line({ time, title, who, done, over, waits, onOpen, onTick }: { time: string; title: string; who?: string; done?: boolean; /** An appointment that has been. */ over?: boolean; /** It has been, and nobody ticked it off. */ waits?: boolean; onOpen: () => void; onTick?: () => void }) {
  const accent = useAccent();
  return (
    <View testID="line" style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 46 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${time} ${title}${waits ? ', done yet?' : done ? ', done' : ''}`} onPress={onOpen} style={{ flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: space.s, opacity: done || over ? 0.55 : 1 }}>
        <T kind="small" size={13} strong={waits} color={waits ? accent.strong : undefined} style={{ width: 62 }}>{time}</T>
        <T size={15.5} numberOfLines={2} style={[{ flexShrink: 1 }, done && { textDecorationLine: 'line-through' }]}>{title}</T>
        {who || waits ? <T kind="small" size={12.5} color={waits ? accent.strong : undefined}>{waits ? 'Done yet?' : who}</T> : null}
      </Pressable>
      {onTick ? <Checkbox small checked={Boolean(done)} label={`${done ? 'Not done yet' : 'Done'}: ${title}`} onPress={onTick} /> : null}
    </View>
  );
}

function Now({ at }: { at: number }) {
  const accent = useAccent();
  return (
    <View accessible accessibilityLabel={`Now ${toTime(at)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, height: 18 }}>
      <T kind="small" size={12} strong color={accent.strong} numberOfLines={1} allowFontScaling={false} style={{ width: 66 }}>{`Now ${toTime(at)}`}</T>
      <View style={{ flex: 1, height: 1.5, backgroundColor: accent.strong, opacity: 0.6 }} />
    </View>
  );
}

/** One thing at a time of the day: only today, or from now on every day, week or month. */
function AddToSchedule({ now, onClose }: { now: number; onClose: () => void }) {
  const { relationshipId, me, partner, couple, sharing } = useMine();
  const { act, busy } = useAction();
  const [title, setTitle] = useState('');
  const [at, setAt] = useState<string | null>(toTime(Math.min(23 * 60 + 45, Math.ceil((now + 1) / 15) * 15)));
  const [often, setOften] = useState<'today' | Often>('today');
  const [both, setBoth] = useState(true);
  const name = title.trim();
  const on = comesBack('month', today());
  const own = couple && !both ? me.id : null;
  const save = async () => {
    const ok = await act(async () => {
      if (often !== 'today') return saveRoutine(relationshipId, { title: name, picture: null, starts: at ?? '09:00', minutes: 30, any_time: !at, open_end: true, earliest: null, latest: null, private_to: own, ...comesBack(often, today()), for_kids: false, child_id: null });
      const id = await saveTask(relationshipId, { ...newTask(), title: name, assigned_to: own, private_to: own, ...onDayOnly(today()) });
      if (at) await saveMark(relationshipId, { day: today(), item_id: id, at, state: null });
    });
    if (ok) { success(); onClose(); }
  };
  return (
    <Sheet title="Add to your schedule" onClose={onClose}>
      <Field label="What is it?" placeholder="Lunch, brush teeth, bath" value={title} onChangeText={setTitle} maxLength={80} autoFocus />
      <TimeField label="When? (optional)" value={at} onChange={setAt} />
      <Chips label="How often?" options={[{ value: 'today', label: 'Only today' }, { value: 'day', label: 'Every day' }, { value: 'week', label: `Every ${weekdays[on.days[0] - 1]}` }, { value: 'month', label: `Monthly, on the ${nth(on.month_day!)}` }]} value={often} onChange={setOften} />
      {couple && partner ? <Chips label="Who sees it?" options={sharing} value={both} onChange={setBoth} /> : null}
      <Button label="Add it" busy={busy} disabled={!name} onPress={() => void save()} />
    </Sheet>
  );
}

/** At the top of Home, whatever it looks like: today, one press away. */
export function TodayButton() {
  const { accents, colors } = useLook();
  const open = useOpenToday();
  return (
    <Press accessibilityRole="button" accessibilityLabel="Today: your schedule and to-dos" hitSlop={4} onPress={open} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingHorizontal: 13, borderRadius: 17, borderWidth: 1, borderColor: accents.home.rim, backgroundColor: colors.surface }}>
      <Icon name="list" size={15} color={accents.home.strong} />
      <T strong size={13.5} color={colors.ink} allowFontScaling={false}>Today</T>
    </Press>
  );
}
