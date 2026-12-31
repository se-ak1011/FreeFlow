import { Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field, Group, Picks, Sheet, SwitchRow, TimeField } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Card, List, Row, Screen, T, useLook } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { addRoutine, deleteRoutine, saveRoutine, useRoutine, type RoutineDraft } from '@/features/day/api';
import { toMinute } from '@/features/day/plan';
import { comesBack, dailyAtFirst, lengthsOrNot, nth, oftenLabel, oftenOf, rangeAround, weekdays } from '@/features/day/routine';
import { useChildren } from '@/features/kids/api';
import { SymbolPicker } from '@/features/kids/symbol-picker';
import { daily, timeFor } from '@/features/kids/symbols';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { space } from '@/theme';

const everyDay = [1, 2, 3, 4, 5, 6, 7];

/** What comes back. The day is planned around it, and the kids hear about their part. */
export default function Routine() {
  const { relationshipId, audience } = useMine();
  const routine = useRoutine();
  const children = useChildren().data ?? [];
  const { act, busy } = useAction();
  const [editing, setEditing] = useState<RoutineDraft | null>(null);
  if (!relationshipId) return <Redirect href="/account" />;
  const items = routine.data ?? [];
  const missing = dailyAtFirst.filter((d) => !items.some((i) => i.title === d.title));
  const kids = children.length > 0;
  return (
    <Screen title="What repeats" audience={audience} loads={[routine]}>
      <T>Meals, brushing teeth and whatever else comes back. Your day is planned around them, and they move a little when an appointment is in the way.</T>
      {items.length ? (
        <List>{items.map((i) => (
          <Row key={i.id} title={i.title} onPress={() => setEditing({ ...i, starts: i.starts.slice(0, 5), earliest: i.earliest?.slice(0, 5) ?? null, latest: i.latest?.slice(0, 5) ?? null })}
            detail={[i.any_time ? 'any time' : i.starts.slice(0, 5), i.open_end ? null : `${i.minutes} min`, i.earliest && i.latest ? `moves between ${i.earliest.slice(0, 5)} and ${i.latest.slice(0, 5)}` : null, oftenLabel(i), i.private_to ? 'only you see it' : null, i.for_kids && kids ? `tells ${children.find((c) => c.id === i.child_id)?.name ?? 'the kids'}` : null].filter(Boolean).join(', ')} />
        ))}</List>
      ) : (
        <Card>
          <T kind="heading">A quick start</T>
          <T kind="small">{dailyAtFirst.map((d) => `${d.title} ${d.starts}`).join(', ')}. You can change every time afterwards.</T>
          <Button label="Add these" busy={busy} onPress={() => void act(() => addRoutine(relationshipId, dailyAtFirst.map((d) => ({ ...d, for_kids: kids && d.for_kids }))))} />
        </Card>
      )}
      {items.length && missing.length ? (
        <Group title="Add with one tap">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>{missing.map((d) => <Button key={d.title + d.starts} small kind="soft" icon="plus" label={d.title} disabled={busy} onPress={() => void act(() => saveRoutine(relationshipId, { ...d, for_kids: kids && d.for_kids }))} />)}</View>
        </Group>
      ) : null}
      <Button kind={items.length ? 'solid' : 'soft'} icon="plus" label="Add something that repeats" onPress={() => setEditing({ title: '', picture: null, starts: '09:00', minutes: 30, any_time: true, open_end: true, earliest: null, latest: null, days: everyDay, for_kids: false, child_id: null })} />
      {editing ? <ItemSheet start={editing} onClose={() => setEditing(null)} /> : null}
    </Screen>
  );
}

/** A day of the month, in one tap. */
function Dates({ value, onChange }: { value: number; onChange: (day: number) => void }) {
  const { accents, colors } = useLook();
  const { home } = accents;
  return (
    <View style={{ gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel="Which day of the month?">
      <T kind="label">Which day of the month?</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
          <View key={d} style={{ width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 }}>
            <Press accessibilityRole="radio" accessibilityLabel={`The ${nth(d)}`} accessibilityState={{ checked: d === value }} aria-checked={d === value} onPress={() => onChange(d)}
              style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: d === value ? home.fill : undefined }}>
              <T strong={d === value} size={15} color={d === value ? home.on : colors.ink} allowFontScaling={false}>{d}</T>
            </Press>
          </View>
        ))}
      </View>
    </View>
  );
}

function ItemSheet({ start, onClose }: { start: RoutineDraft; onClose: () => void }) {
  const { relationshipId, me, partner, couple, sharing } = useMine();
  const children = useChildren().data ?? [];
  const { act, busy } = useAction();
  const colors = useColors();
  const [item, setItem] = useState(start);
  const [often, setOften] = useState(oftenOf(start));
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) onClose(); };
  const title = item.title.trim();
  // The picture follows from the name until someone chooses another.
  const guess = daily.find((d) => d.label.toLowerCase() === title.toLowerCase())?.id ?? null;
  const picture = item.picture ?? guess;
  const moves = Boolean(item.earliest && item.latest);
  // It has to fit in between, at its own time too.
  const wrong = moves && (toMinute(item.starts) < toMinute(item.earliest!) || toMinute(item.starts) + item.minutes > toMinute(item.latest!));
  return (
    <Sheet title={start.id ? 'Edit' : 'What repeats?'} onClose={onClose}>
      <Field label="What is it?" placeholder="Dinner, brush teeth, walk the dog" value={item.title} onChangeText={(t) => setItem({ ...item, title: t })} maxLength={80} autoFocus={!start.id} />
      <TimeField label="When? (optional)" value={item.any_time ? null : item.starts} onChange={(starts) => setItem({ ...item, ...(starts ? { starts, any_time: false } : { any_time: true, earliest: null, latest: null, for_kids: false }) })} />
      {item.any_time ? <T kind="small">Without a time it’s simply on your list for the day.</T> : null}
      <Chips label="How long? (optional)" options={lengthsOrNot(item.minutes)} value={item.open_end ? null : item.minutes} onChange={(minutes) => setItem({ ...item, open_end: minutes === null, minutes: minutes ?? 30 })} />
      {item.any_time ? null : <SwitchRow title="It can move between two times" detail="It makes room for an appointment, but stays in between" icon="move" on={moves}
        onChange={(on) => setItem({ ...item, ...(on ? rangeAround(item.starts, item.minutes) : { earliest: null, latest: null }) })} />}
      {moves ? (
        <View style={{ flexDirection: 'row', gap: space.m }}>
          <TimeField label="Not before" value={item.earliest!} onChange={(earliest) => setItem({ ...item, ...(earliest ? { earliest } : { earliest: null, latest: null }) })} />
          <TimeField label="Done by" value={item.latest!} onChange={(latest) => setItem({ ...item, ...(latest ? { latest } : { earliest: null, latest: null }) })} />
        </View>
      ) : null}
      {wrong ? <T kind="small" color={colors.danger}>{`${item.starts} doesn’t fit in between those times.`}</T> : null}
      <Chips label="How often?" options={[{ value: 'day' as const, label: 'Every day' }, { value: 'week' as const, label: 'Every week' }, { value: 'month' as const, label: 'Every month' }]} value={often} onChange={(next) => { setOften(next); setItem({ ...item, ...comesBack(next, today()) }); }} />
      {often === 'week' ? <Picks label="Which days?" options={weekdays.map((label, i) => ({ value: i + 1, label }))} values={item.days} onChange={(days) => setItem({ ...item, days: [...days].sort() })} /> : null}
      {often === 'month' ? (
        <>
          <Dates value={item.month_day ?? 1} onChange={(month_day) => setItem({ ...item, month_day })} />
          <T kind="small">{`Every month on the ${nth(item.month_day ?? 1)}${(item.month_day ?? 1) > 28 ? ', or the last day of a shorter month' : ''}.`}</T>
        </>
      ) : null}
      {couple && partner ? <Chips label="Who sees it?" options={sharing} value={!item.private_to} onChange={(both) => setItem({ ...item, private_to: both ? null : me.id, ...(!both && { for_kids: false, child_id: null }) })} /> : null}
      {children.length && !item.any_time && !item.private_to ? <SwitchRow title="Tell the kids" detail="Their space gives them a heads-up when it’s nearly time" icon="bell" on={item.for_kids} onChange={(for_kids) => setItem({ ...item, for_kids })} /> : null}
      {item.for_kids && children.length > 1 ? <Chips label="Who?" options={[{ value: null as string | null, label: 'All the kids' }, ...children.map((c) => ({ value: c.id as string | null, label: c.name }))]} value={item.child_id} onChange={(child_id) => setItem({ ...item, child_id })} /> : null}
      {item.for_kids && children.length ? (
        <>
          <SymbolPicker label="Picture for the kids" options={daily} value={picture} onChange={(id) => setItem({ ...item, picture: id })} />
          {title ? <T kind="small">{`They will see: “It’s time ${timeFor({ title, picture })}!”`}</T> : null}
        </>
      ) : null}
      <Button label="Save" busy={busy} disabled={!title || !item.days.length || wrong} onPress={() => void run(() => saveRoutine(relationshipId, { ...item, title, picture }))} />
      {start.id ? <Button kind="danger" label="Remove" onPress={() => confirm('Remove this?', 'It disappears from every day.', 'Remove', () => void run(() => deleteRoutine(start.id!)))} /> : null}
    </Sheet>
  );
}
