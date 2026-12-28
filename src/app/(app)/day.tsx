import { Redirect, router } from 'expo-router';
import { use, useState } from 'react';
import { View } from 'react-native';
import { UrgencyDot } from '@/components/badge';
import { Group, Segments } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Card, Icon, IconButton, Inline, List, Row, Screen, T, useAccent } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { BusyCard, FreeSheet } from '@/features/busy/card';
import { useBusy } from '@/features/busy/provider';
import { Asked } from '@/features/day/asked';
import { saveEnd, saveMark } from '@/features/day/api';
import { freeTime, onlyFor, toTime, type Minute, type Slot } from '@/features/day/plan';
import { DayStart } from '@/features/day/good-morning';
import { SlotSheet, useTickSlot } from '@/features/day/slot-sheet';
import { Timeline } from '@/features/day/timeline';
import { useDay, useWhose, type Stretch } from '@/features/day/use-day';
import { useChildren } from '@/features/kids/api';
import { useAction } from '@/lib/data';
import { addDays, dayLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';

/** One day, hour by hour. */
export default function DayPage() {
  const { relationshipId, partner, audience } = useMine();
  const [day, setDay] = useState(today());
  const { whose, person, choose, options } = useWhose();
  const [stretch, setStretch] = useState<Stretch | null>(null);
  const all = useDay(day, stretch);
  const inline = use(Inline);
  const colors = useColors();
  const accent = useAccent();
  const children = useChildren().data ?? [];
  const tickSlot = useTickSlot(day, all);
  const { act, busy } = useAction();
  const [open, setOpen] = useState<Slot | null>(null);
  const [free, setFree] = useState(false);
  const busyNow = useBusy();
  if (!relationshipId) return <Redirect href="/account" />;
  const { minute } = all;
  const slots = onlyFor(all.slots, person);
  const [allDay, later] = [onlyFor(all.allDay, person), onlyFor(all.later, person)];
  const skipped = [...all.routine, ...all.tasks, ...all.todos].filter((i) => all.marks.some((m) => m.item_id === i.id && m.state === 'skipped'));
  const move = (by: number) => { tick(); setDay(addDays(day, by)); };

  // Something that repeats only takes longer this once.
  const letGo = async (slot: Slot, to: Minute) => {
    const ends = all.entries.get(slot.id)?.ends;
    if (!ends) return;
    setStretch({ id: slot.id, to });
    await act(() => (ends.repeats ? saveMark(relationshipId, { day, item_id: ends.id, at: null, state: null, minutes: to - slot.from }) : saveEnd(ends.kind, ends.id, toTime(to))));
    setStretch(null);
  };

  return (
    <>
      <Screen title={dayLabel(day)} audience={inline ? undefined : partner ? `You and ${partner.display_name} share the routine and appointments` : audience} loads={all.loads}
        action={<View style={{ flexDirection: 'row', alignItems: 'center' }}><IconButton name="chevron-left" label="The day before" onPress={() => move(-1)} />{inline ? <T kind="label">{dayLabel(day)}</T> : null}<IconButton name="chevron-right" label="The day after" onPress={() => move(1)} /></View>}>
        {inline || !all.isToday ? null : <BusyCard />}
        {options ? <Segments name="Whose day?" options={options} value={whose} onChange={choose} /> : null}
        {all.isToday ? <DayStart /> : <Button small kind="plain" label="Back to today" onPress={() => setDay(today())} />}
        {all.asked.length ? <Card style={{ gap: space.l }}>{all.asked.map((w) => <Asked key={w.id} want={w} items={children} slots={slots} after={minute ?? 0} />)}</Card> : null}
        {allDay.length ? <List>{allDay.map((e) => <Row key={e.key} icon="sun" title={e.title} detail="All day" onPress={e.open} />)}</List> : null}
        <Card style={{ paddingHorizontal: space.m }}>
          <Timeline slots={slots} all={all} held={stretch?.id} onOpen={(s) => { const known = all.entries.get(s.id); if (known) known.open(); else setOpen(s); }} onTick={(s) => void tickSlot(s)}
            onAdd={(at) => all.calendar.add(day, at)} onStretch={setStretch} onLetGo={(s, to) => void letGo(s, to)} />
        </Card>
        {slots.some((s) => all.entries.get(s.id)?.ends) ? <T kind="small">Pull the lower edge of an appointment to make it longer. Meals and to-dos move out of the way, appointments never do.</T> : null}
        {later.length ? (
          <Group title={all.gentle ? 'Can wait: take it easy today' : 'If there is time left'} note="Tap one to give it a time.">
            <List>{later.slice(0, 8).map((l) => <Row key={l.id} title={l.title} onPress={busy ? undefined : () => void act(() => saveMark(relationshipId, { day, item_id: l.id, at: freeTime(slots, minute ?? 0, 30), state: null }))} right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}><UrgencyDot value={l.urgency} /><Icon name="plus" size={18} color={colors.muted} /></View>} />)}</List>
          </Group>
        ) : null}
        {skipped.length ? (
          <Group title="Not today">
            <List>{skipped.map((s) => <Row key={s.id} title={s.title} onPress={busy ? undefined : () => void act(() => saveMark(relationshipId, { day, item_id: s.id, at: null, state: null }))} right={<T kind="small" strong color={accent.strong}>Put back</T>} />)}</List>
          </Group>
        ) : null}
        {all.isToday && !busyNow.mine ? <Button kind="soft" icon="play" label="Start something else" onPress={() => setFree(true)} /> : null}
        <Button kind="soft" icon="repeat" label="What comes back every day" onPress={() => router.push('/routine')} />
        <Button kind="soft" icon="plus" label="Add an appointment" onPress={() => all.calendar.add(day)} />
      </Screen>
      {open ? <SlotSheet key={open.id} slot={open} day={day} all={all} onClose={() => setOpen(null)} /> : null}
      {free ? <FreeSheet onClose={() => setFree(false)} /> : null}
      {all.sheets}
    </>
  );
}
