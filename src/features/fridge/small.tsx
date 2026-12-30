import { useState } from 'react';
import { Button } from '@/components/ui';
import type { FridgeItem } from '@/lib/types';
import { tick } from '@/lib/haptics';
import { useFridge } from './api';
import { FridgeView } from './fridge-view';
import { Questions } from './questions';
import { FoodSheet } from './sheets';

/** Only the fridge and the cupboard, for where there is a shopping list under them already. */
export function Kitchen() {
  const items = useFridge().data;
  const [open, setOpen] = useState<FridgeItem | 'all' | null>(null);
  if (!items) return null;
  return (
    <>
      {items.length ? <FridgeView items={items} onOpen={setOpen} /> : <Button small kind="soft" icon="check-square" label="What do you have?" onPress={() => { tick(); setOpen('all'); }} />}
      {open === 'all' ? <Questions items={items} onClose={() => setOpen(null)} /> : open ? <FoodSheet start={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
