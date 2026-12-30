import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useLists } from '@/features/dashboard/data';
import { useMeals } from '@/features/meals/api';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import type { FridgeItem } from '@/lib/types';
import { space } from '@/theme';
import { settleKitchen, shopForFridge, useFridge } from './api';
import { Food } from './food';
import { missing } from './fridge';
import { FridgeView } from './fridge-view';
import { useMouths } from './keeper';
import { isKept, takes } from './kitchen';
import { Questions } from './questions';
import { FoodSheet, newFood } from './sheets';

/** The kitchen as a drawing, and what is missing from it. The other side of the shopping list. */
export function Fridge() {
  const { relationshipId } = useCouple();
  const items = useFridge();
  const lists = useLists().data ?? [];
  const { act, busy } = useAction();
  const [editing, setEditing] = useState<FridgeItem | 'new' | null>(null);
  const [filling, setFilling] = useState(false);
  const all = items.data ?? [];
  // What is always wanted is on the list by itself.
  const toBuy = missing(all, lists).filter((m) => !m.listed && !m.item.staple);
  return (
    <>
      {all.length ? <FridgeView items={all} onOpen={setEditing} /> : (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>{([['milk', 100], ['cheese', 50], ['bananas', 0]] as const).map(([p, l]) => <Food key={p} picture={p} level={l} size={64} />)}</View>
          <T>{items.isPending ? 'Loading…' : 'Tap what you have once. After that it counts down as you use it, and what runs low goes on your shopping list by itself.'}</T>
          {items.isPending ? null : <Button icon="check-square" label="What do you have?" onPress={() => { tick(); setFilling(true); }} />}
        </Card>
      )}
      {toBuy.length ? <Button small kind="soft" icon="shopping-cart" label={`Put ${toBuy.length === 1 ? toBuy[0].item.name.toLowerCase() : `${toBuy.length} more that ran out`} on the list`} disabled={busy} onPress={() => void act(() => shopForFridge(relationshipId, toBuy.map((m) => m.item.name))).then((ok) => { if (ok) success(); })} /> : null}
      <TodaysMeals items={all} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {all.length ? <Button small kind="soft" icon="check-square" label="What do you have?" onPress={() => { tick(); setFilling(true); }} /> : null}
        <Button small kind="soft" icon="plus" label="Add one" name="Add something to the kitchen" onPress={() => setEditing('new')} />
      </View>
      {filling ? <Questions items={all} onClose={() => setFilling(false)} /> : null}
      {editing ? <FoodSheet start={editing === 'new' ? newFood() : editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

/** What is on the table today, to take off right away. Otherwise it comes off by itself tomorrow. */
function TodaysMeals({ items }: { items: FridgeItem[] }) {
  const meals = (useMeals().data ?? []).filter((m) => m.day === today() && !m.used && m.ingredients.length);
  const mouths = useMouths();
  const { act, busy } = useAction();
  if (!isKept(items)) return null;
  return meals.map((m) => {
    const taken = takes(m, items, mouths);
    if (!taken.length) return null;
    const names = taken.map((t) => `${items.find((i) => i.id === t.item)!.name}${t.uses > 1 ? ` ${t.uses}` : ''}`).join(', ');
    return (
      <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <View style={{ flex: 1 }}><T kind="label">{m.title}</T><T kind="small" size={13}>Takes {names}</T></View>
        <Button small kind="soft" icon="check" label="Made it" name={`Made it: ${m.title}`} disabled={busy} onPress={() => void act(() => settleKitchen({ eaten: [{ meal: m.id, takes: taken }], planned: [] })).then((ok) => { if (ok) success(); })} />
      </View>
    );
  });
}
