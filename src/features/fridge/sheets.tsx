import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field, Sheet, SwitchRow } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { success } from '@/lib/haptics';
import { removeFoods, saveFood } from './api';
import { Food } from './food';
import { levels, places, type FridgeDraft } from './fridge';
import { fromName, left, levelOf } from './kitchen';
import { Many } from './questions';

export const newFood = (): FridgeDraft => ({ name: '', picture: 'box', place: 'shelf', level: 100, pack: null, staple: true });

/** Something in the fridge: how much there is, and where it is. */
export function FoodSheet({ start, onClose }: { start: FridgeDraft; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [food, setFood] = useState(start);
  const [placed, setPlaced] = useState(Boolean(start.id));
  const nearest = levels.reduce((best, l) => (Math.abs(l.value - food.level) < Math.abs(best.value - food.level) ? l : best)).value;
  // The drawing and the place follow what someone types, until they choose a place themselves.
  const rename = (name: string) => { const { picture, place, pack } = fromName(name); setFood((f) => ({ ...f, name, picture, ...(placed ? {} : { place, pack, level: 100 }) })); };
  const pack = food.pack ?? null;
  const many = left({ level: food.level, pack });
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) { success(); onClose(); } };
  return (
    <Sheet title={start.id ? start.name : 'New in the kitchen'} onClose={onClose}>
      <View style={{ alignItems: 'center' }}><Food picture={food.picture} level={food.level} size={112} /></View>
      {pack && many !== null ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-evenly' }}>
          <View style={{ alignItems: 'center' }}><T kind="label">Left</T><Many of="Left" value={many} max={pack} onChange={(n) => setFood({ ...food, level: levelOf(n, pack) })} /></View>
          <View style={{ alignItems: 'center' }}><T kind="label">When it’s full</T><Many of="When it’s full" value={pack} least={1} onChange={(n) => setFood({ ...food, pack: n, level: levelOf(many === pack ? n : many, n) })} /></View>
        </View>
      ) : <Chips label="How much is left?" options={levels} value={nearest} onChange={(level) => setFood({ ...food, level })} />}
      {food.level === 0 ? <T kind="small">It stays as an outline, so you can see it’s missing.</T> : null}
      <Field label="What is it?" value={food.name} onChangeText={rename} maxLength={60} placeholder="Bananas" />
      <Chips label="Where?" options={places} value={food.place} onChange={(place) => { setPlaced(true); setFood({ ...food, place }); }} />
      <SwitchRow title="Always have it" detail="It goes on the shopping list by itself" icon="shopping-cart" on={food.staple ?? false} onChange={(staple) => setFood({ ...food, staple })} />
      <Button label="Save" busy={busy} disabled={!food.name.trim()} onPress={() => void run(() => saveFood(relationshipId, { id: food.id, name: food.name.trim(), picture: food.picture, place: food.place, level: food.level, pack, staple: food.staple }))} />
      {start.id ? <Button kind="danger" label="Not needed any more" busy={busy} onPress={() => void run(() => removeFoods([start.id!]))} /> : null}
    </Sheet>
  );
}
