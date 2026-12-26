import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { BoardCard, Hint, Item } from '@/components/board';
import { useCouple } from '@/features/account/session';
import { addDays, dayLabel, today } from '@/lib/dates';
import type { Meal } from '@/lib/types';
import { useMeals, type MealDraft } from './api';
import { mealName, mealsOn } from './plan';
import { MealSheet, newMeal } from './sheets';

export function MealLine({ meal, day, onOpen }: { meal: Meal; /** Where the day isn't said above it. */ day?: boolean; onOpen: () => void }) {
  const { nameOf } = useCouple();
  return <Item title={meal.title} onPress={onOpen} end={meal.cook_id ? <View accessible accessibilityLabel={`${nameOf(meal.cook_id)} cooks`}><Avatar id={meal.cook_id} size={22} /></View> : null}
    detail={[day && dayLabel(meal.day), day ? mealName(meal.meal).toLowerCase() : mealName(meal.meal), meal.easy && 'easy'].filter(Boolean).join(', ')} />;
}

/** Today and the two days after it. The week is behind it. */
export function MealsCard() {
  const all = useMeals();
  const [open, setOpen] = useState<MealDraft | null>(null);
  const now = today();
  const next = [now, addDays(now, 1), addDays(now, 2)].flatMap((day) => mealsOn(all.data ?? [], day));
  return (
    <BoardCard title="Meals" icon="coffee" tone="plum" href="/household/meals" addLabel="New meal" onAdd={() => setOpen(newMeal())}>
      {next.map((m) => <MealLine key={m.id} meal={m} day onOpen={() => setOpen(m)} />)}
      {all.data && !next.length ? <Hint>Nothing planned for the next days.</Hint> : null}
      {open ? <MealSheet start={open} onClose={() => setOpen(null)} /> : null}
    </BoardCard>
  );
}
