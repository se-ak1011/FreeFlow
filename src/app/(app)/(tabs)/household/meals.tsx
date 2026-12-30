import { usePathname } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { usePremium } from '@/components/premium';
import { Button, Card, IconButton, Screen, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useLists } from '@/features/dashboard/data';
import { FlowChat } from '@/features/flow/chat';
import { KitchenKeeper } from '@/features/fridge/keeper';
import { useMeals, type MealDraft } from '@/features/meals/api';
import { MealLine } from '@/features/meals/card';
import { mealsOn, needed } from '@/features/meals/plan';
import { MealSheet, newMeal, ShopSheet } from '@/features/meals/sheets';
import { addDays, dayLabel, fromDay, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';

const short = (day: string) => fromDay(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The meals of seven days, from today on, so that none of them is over yet. */
export default function MealsPage() {
  const path = usePathname();
  const accent = useAccent();
  const meals = useMeals();
  const lists = useLists();
  const now = today();
  const [first, setFirst] = useState(now);
  const [open, setOpen] = useState<MealDraft | null>(null);
  const [sheet, setSheet] = useState<'shop' | 'flow' | null>(null);
  const { flow } = usePremium();
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const all = meals.data ?? [];
  // What was eaten needs no shopping.
  const from = first > now ? first : now;
  const count = needed(all, lists.data ?? [], from, days[6]).items.length;
  const turn = (by: number) => { tick(); setFirst(addDays(first, by)); };
  return (
    <>
      <Screen title="Meals" audience={useCouple().audience} loads={[meals, lists]}>
        <KitchenKeeper />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          <Button small premium={flow} icon="message-circle" label="Plan with Flow" onPress={() => { tick(); setSheet('flow'); }} />
          {count ? <Button small kind="soft" icon="shopping-cart" label={`Shopping for these days (${count})`} onPress={() => { tick(); setSheet('shop'); }} /> : null}
        </View>
        <Card style={{ gap: space.s }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconButton name="chevron-left" label="Seven days earlier" onPress={() => turn(-7)} />
            <T kind="heading" size={19} style={{ flex: 1, textAlign: 'center' }}>{first === now ? 'The next 7 days' : `${short(first)} to ${short(days[6])}`}</T>
            <IconButton name="chevron-right" label="Seven days later" onPress={() => turn(7)} />
          </View>
          {first === now ? null : <Button small kind="plain" label="Back to today" onPress={() => setFirst(now)} />}
          {days.map((d) => (
            <View key={d} style={[{ flexDirection: 'row', gap: space.s, borderRadius: 14, paddingLeft: 10, paddingVertical: 4 }, d === now && { backgroundColor: accent.soft }, d < now && { opacity: 0.6 }]}>
              <View style={{ flex: 1, justifyContent: 'center' }}>
                <T kind="label" color={d === now ? accent.strong : undefined}>{dayLabel(d)}</T>
                {mealsOn(all, d).map((m) => <MealLine key={m.id} meal={m} onOpen={() => setOpen(m)} />)}
              </View>
              <IconButton name="plus" label={`Add a meal, ${dayLabel(d)}`} onPress={() => setOpen(newMeal(d))} />
            </View>
          ))}
        </Card>
      </Screen>
      {open ? <MealSheet start={open} onClose={() => setOpen(null)} /> : null}
      {sheet === 'shop' ? <ShopSheet from={from} to={days[6]} onClose={() => setSheet(null)} /> : null}
      {sheet === 'flow' ? <FlowChat path={path} onClose={() => setSheet(null)} first={['Plan our dinners this week', 'Something easy for tonight', 'Use up what we have', 'Change one of our meals']} /> : null}
    </>
  );
}
