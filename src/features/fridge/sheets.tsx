import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field, Sheet } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { success } from '@/lib/haptics';
import type { FridgePlace } from '@/lib/types';
import { removeFoods, saveFood } from './api';
import { Food } from './food';
import { pictureFor } from './foods';
import { levels, places, type FridgeDraft } from './fridge';

const usualPlace: Record<string, FridgePlace> = Object.fromEntries([
  ...['milk', 'juice', 'water', 'can', 'wine', 'sauce', 'jar', 'bottle', 'eggs', 'butter'].map((k) => [k, 'door']),
  ...['bananas', 'apples', 'oranges', 'lemons', 'grapes', 'berries', 'tomatoes', 'cucumber', 'carrots', 'peppers', 'lettuce', 'broccoli', 'onions', 'garlic', 'potatoes', 'mushrooms', 'avocados', 'herbs'].map((k) => [k, 'drawer']),
  ...['icecream', 'peas', 'chips', 'pizza'].map((k) => [k, 'freezer']), ...['pasta', 'rice', 'cereal', 'tin', 'bread'].map((k) => [k, 'cupboard']),
]);
export const newFood = (): FridgeDraft => ({ name: '', picture: 'box', place: 'shelf', level: 100 });

/** Something in the fridge: how much there is, and where it is. */
export function FoodSheet({ start, onClose }: { start: FridgeDraft; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [food, setFood] = useState(start);
  const [placed, setPlaced] = useState(Boolean(start.id));
  const nearest = levels.reduce((best, l) => (Math.abs(l.value - food.level) < Math.abs(best.value - food.level) ? l : best)).value;
  // The drawing and the place follow what someone types, until they choose a place themselves.
  const rename = (name: string) => { const picture = pictureFor(name); setFood((f) => ({ ...f, name, picture, place: placed ? f.place : usualPlace[picture] ?? 'shelf' })); };
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) { success(); onClose(); } };
  return (
    <Sheet title={start.id ? start.name : 'New in the fridge'} onClose={onClose}>
      <View style={{ alignItems: 'center' }}><Food picture={food.picture} level={food.level} size={112} /></View>
      <Chips label="How much is left?" options={levels} value={nearest} onChange={(level) => setFood({ ...food, level })} />
      {food.level === 0 ? <T kind="small">It stays as an outline, so you can see it’s missing.</T> : null}
      <Field label="What is it?" value={food.name} onChangeText={rename} maxLength={60} placeholder="Bananas" />
      <Chips label="Where?" options={places} value={food.place} onChange={(place) => { setPlaced(true); setFood({ ...food, place }); }} />
      <Button label="Save" busy={busy} disabled={!food.name.trim()} onPress={() => void run(() => saveFood(relationshipId, { id: food.id, name: food.name.trim(), picture: food.picture, place: food.place, level: food.level }))} />
      {start.id ? <Button kind="danger" label="We don’t need this any more" busy={busy} onPress={() => void run(() => removeFoods([start.id!]))} /> : null}
    </Sheet>
  );
}
