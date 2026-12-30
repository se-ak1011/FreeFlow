import { useEffect } from 'react';
import { useCouple } from '@/features/account/session';
import { useChildren } from '@/features/kids/api';
import { useMeals } from '@/features/meals/api';
import { refresh } from '@/lib/data';
import { today } from '@/lib/dates';
import { announce } from '@/lib/live';
import { settleKitchen, useFridge } from './api';
import { settle } from './kitchen';

/** How many eat along. */
export function useMouths() {
  const { partner } = useCouple();
  return 1 + (partner ? 1 : 0) + (useChildren().data?.length ?? 0);
}

// What was sent already, so that a phone without a connection doesn't keep trying.
let sent = '';
/** Takes what the meals used off the kitchen, and puts what the next ones need on the shopping list. Nobody has to do anything for it. */
export function KitchenKeeper() {
  const items = useFridge();
  const meals = useMeals();
  const children = useChildren();
  const mouths = useMouths();
  const ready = items.data && meals.data && children.data && !items.isFetching && !meals.isFetching;
  useEffect(() => {
    if (!ready) return;
    const settling = settle(items.data!, meals.data!, mouths, today());
    const key = JSON.stringify(settling);
    if (key === sent || !(settling.eaten.length || settling.planned.length)) return;
    sent = key;
    settleKitchen(settling).then(() => { announce(); void refresh(); }, () => {});
  }, [ready, items.data, meals.data, mouths]);
  return null;
}
