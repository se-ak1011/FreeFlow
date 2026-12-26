import { Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field, Group, Picks, Sheet, SwitchRow, TimeField } from '@/components/forms';
import { Button, Card, List, Row, Screen, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { addRoutine, deleteRoutine, saveRoutine, useRoutine, type RoutineDraft } from '@/features/day/api';
import { dailyAtFirst, daysLabel, weekdays } from '@/features/day/routine';
import { useChildren } from '@/features/kids/api';
import { SymbolPicker } from '@/features/kids/symbol-picker';
import { daily, timeFor } from '@/features/kids/symbols';
import { useAction } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import { space } from '@/theme';

const lengths = [5, 10, 15, 30, 45, 60, 90, 120];
const everyDay = [1, 2, 3, 4, 5, 6, 7];

/** What comes back every day. The day is planned around it, and the kids hear about their part. */
export default function Routine() {
  const { relationshipId, partner } = useCouple();
  const routine = useRoutine();
  const children = useChildren().data ?? [];
  const { act, busy } = useAction();
  const [editing, setEditing] = useState<RoutineDraft | null>(null);
  if (!relationshipId) return <Redirect href="/account" />;
  const items = routine.data ?? [];
  const missing = dailyAtFirst.filter((d) => !items.some((i) => i.title === d.title));
  const kids = children.length > 0;
  return (
    <Screen title="Every day" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} loads={[routine]}>
      <T>Meals, brushing teeth and whatever else comes back. Your day is planned around them, and they move a little when an appointment is in the way.</T>
      {items.length ? (
        <List>{items.map((i) => (
          <Row key={i.id} title={i.title} onPress={() => setEditing({ ...i, starts: i.starts.slice(0, 5) })}
            detail={[i.starts.slice(0, 5), `${i.minutes} min`, daysLabel(i.days), i.for_kids && kids ? `tells ${children.find((c) => c.id === i.child_id)?.name ?? 'the kids'}` : null].filter(Boolean).join(', ')} />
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
      <Button kind={items.length ? 'solid' : 'soft'} icon="plus" label="Something else" onPress={() => setEditing({ title: '', picture: null, starts: '09:00', minutes: 30, days: everyDay, for_kids: false, child_id: null })} />
      {editing ? <ItemSheet start={editing} onClose={() => setEditing(null)} /> : null}
    </Screen>
  );
}

function ItemSheet({ start, onClose }: { start: RoutineDraft; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const children = useChildren().data ?? [];
  const { act, busy } = useAction();
  const [item, setItem] = useState(start);
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) onClose(); };
  const title = item.title.trim();
  // The picture follows from the name until someone chooses another.
  const guess = daily.find((d) => d.label.toLowerCase() === title.toLowerCase())?.id ?? null;
  const picture = item.picture ?? guess;
  const times = [...new Set([...lengths, item.minutes])].sort((a, b) => a - b);
  return (
    <Sheet title={start.id ? 'Edit' : 'Every day'} onClose={onClose}>
      <Field label="What is it?" placeholder="Dinner, brush teeth, walk the dog" value={item.title} onChangeText={(t) => setItem({ ...item, title: t })} maxLength={80} autoFocus={!start.id} />
      <TimeField label="When?" value={item.starts} onChange={(starts) => setItem({ ...item, starts: starts ?? '09:00' })} />
      <Chips label="How long?" options={times.map((m) => ({ value: m, label: m < 60 ? `${m} min` : m === 60 ? '1 hour' : `${Number((m / 60).toFixed(2))} hours` }))} value={item.minutes} onChange={(minutes) => setItem({ ...item, minutes })} />
      <Picks label="Which days?" options={weekdays.map((label, i) => ({ value: i + 1, label }))} values={item.days} onChange={(days) => setItem({ ...item, days: [...days].sort() })} />
      {children.length ? <SwitchRow title="Tell the kids" detail="Their space gives them a heads-up when it’s nearly time" icon="bell" on={item.for_kids} onChange={(for_kids) => setItem({ ...item, for_kids })} /> : null}
      {item.for_kids && children.length > 1 ? <Chips label="Who?" options={[{ value: null as string | null, label: 'All the kids' }, ...children.map((c) => ({ value: c.id as string | null, label: c.name }))]} value={item.child_id} onChange={(child_id) => setItem({ ...item, child_id })} /> : null}
      {item.for_kids && children.length ? (
        <>
          <SymbolPicker label="Picture for the kids" options={daily} value={picture} onChange={(id) => setItem({ ...item, picture: id })} />
          {title ? <T kind="small">{`They will see: “It’s time ${timeFor({ title, picture })}!”`}</T> : null}
        </>
      ) : null}
      <Button label="Save" busy={busy} disabled={!title || !item.days.length} onPress={() => void run(() => saveRoutine(relationshipId, { ...item, title, picture }))} />
      {start.id ? <Button kind="danger" label="Remove" onPress={() => confirm('Remove this?', 'It disappears from every day.', 'Remove', () => void run(() => deleteRoutine(start.id!)))} /> : null}
    </Sheet>
  );
}
