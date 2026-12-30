import { useState } from 'react';
import { View } from 'react-native';
import { Chips, DateField, Field, Sheet, SwitchRow } from '@/components/forms';
import { Button, Checkbox, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useLists } from '@/features/dashboard/data';
import { useFridge } from '@/features/fridge/api';
import { isKept } from '@/features/fridge/kitchen';
import { useSheet } from '@/features/home/parts';
import { today } from '@/lib/dates';
import { success } from '@/lib/haptics';
import { space } from '@/theme';
import { deleteMeal, saveMeal, shopFor, useMeals, type MealDraft } from './api';
import { ingredientsFrom, known, mealKinds, needed } from './plan';

export const newMeal = (day = today()): MealDraft => ({ day, meal: 'dinner', title: '', ingredients: [], notes: '', easy: false, shopped: false, cook_id: null });

export function MealSheet({ start, onClose }: { start: MealDraft; onClose: () => void }) {
  const { people, relationshipId } = useCouple();
  const { busy, submit, askDelete } = useSheet(onClose);
  const [meal, setMeal] = useState(start);
  const [text, setText] = useState(start.ingredients.join('\n'));
  const before = known(useMeals().data ?? [], meal.meal, meal.easy).slice(0, 6);
  const kept = isKept(useFridge().data ?? []);
  const { id, title } = meal;
  const save = () => {
    const ingredients = ingredientsFrom(text);
    // What is new has to be bought again.
    const shopped = meal.shopped && ingredients.every((i) => start.ingredients.includes(i));
    return submit(() => saveMeal(relationshipId, { ...meal, title: title.trim(), notes: meal.notes.trim(), ingredients, shopped }));
  };
  return (
    <Sheet title={id ? 'Edit meal' : 'New meal'} onClose={onClose}>
      <Field label="What are you having?" placeholder="Pasta bake, soup, leftovers" value={title} onChangeText={(v) => setMeal({ ...meal, title: v })} maxLength={120} />
      {!id && !title.trim() && before.length ? (
        <View style={{ gap: space.s }}>
          <T kind="small">Had before</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {before.map((b) => <Button key={b.id} small kind="soft" label={b.title} onPress={() => { setMeal({ ...meal, title: b.title, notes: b.notes, easy: b.easy }); setText(b.ingredients.join('\n')); }} />)}
          </View>
        </View>
      ) : null}
      <Chips label="Which meal?" options={mealKinds} value={meal.meal} onChange={(v) => setMeal({ ...meal, meal: v })} />
      <DateField label="Which day?" value={meal.day} onChange={(day) => setMeal({ ...meal, day: day ?? meal.day })} />
      <Field label="What do you need?" hint={kept ? 'One on each line. What you don’t have goes on the shopping list by itself, in the week it’s for.' : 'One on each line. You can put them on the shopping list later.'} placeholder={'500 g pasta\nTomato sauce'} value={text} onChangeText={setText} multiline maxLength={3000} style={{ minHeight: 96 }} />
      {people.length ? <Chips label="Who cooks?" options={people} value={meal.cook_id} onChange={(cook_id) => setMeal({ ...meal, cook_id })} /> : null}
      <SwitchRow title="Easy" detail="For days with little energy" icon="battery-charging" on={meal.easy} onChange={(easy) => setMeal({ ...meal, easy })} />
      <Field label="How do you make it? (optional)" value={meal.notes} onChangeText={(notes) => setMeal({ ...meal, notes })} multiline maxLength={4000} style={{ minHeight: 76 }} />
      <Button label="Save meal" busy={busy} disabled={!title.trim()} onPress={() => void save()} />
      {id ? <Button kind="danger" label="Delete meal" onPress={() => askDelete('meal', () => deleteMeal(id))} /> : null}
    </Sheet>
  );
}

/** What the meals still need. Take off what is in the cupboard, and the rest goes on the list. */
export function ShopSheet({ from, to, onClose }: { from: string; to: string; onClose: () => void }) {
  const { relationshipId } = useCouple();
  const { busy, submit } = useSheet(onClose);
  const lists = useLists().data ?? [];
  const planned = useMeals().data ?? [];
  // As it was when it opened, so nothing moves under a finger.
  const [{ items, meals }] = useState(() => needed(planned, lists, from, to));
  const [off, setOff] = useState(() => items.filter((i) => i.listed).map((i) => i.name));
  const [list, setList] = useState<string | null>(lists[0]?.id ?? null);
  const buy = items.filter((i) => !off.includes(i.name));
  return (
    <Sheet title="What do we need?" onClose={onClose}>
      <T kind="small">Untick what you already have.</T>
      <View>
        {items.map((i) => {
          const on = !off.includes(i.name);
          return (
            <View key={i.name} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: 4, paddingLeft: 4 }}>
              <Checkbox checked={on} label={i.name} onPress={() => setOff(on ? [...off, i.name] : off.filter((o) => o !== i.name))} />
              <View style={{ flex: 1 }}>
                <T kind="label">{i.name}</T>
                <T kind="small" size={13}>{[i.listed && 'On the list already', i.for.join(', ')].filter(Boolean).join(', ')}</T>
              </View>
            </View>
          );
        })}
      </View>
      {lists.length > 1 ? <Chips label="Which list?" options={lists.map((l) => ({ value: l.id as string | null, label: l.name }))} value={list} onChange={setList} /> : null}
      <Button label={buy.length ? `Put ${buy.length} on the shopping list` : 'Everything is there'} icon={buy.length ? 'shopping-cart' : 'check'} busy={busy}
        onPress={() => void submit(async () => { await shopFor(relationshipId, list, buy, meals.map((m) => m.id)); success(); })} />
    </Sheet>
  );
}
