import type { ImagePickerAsset } from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';
import { Sheet } from '@/components/forms';
import { usePremium } from '@/components/premium';
import { Button, Card, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useLists } from '@/features/dashboard/data';
import { useAction } from '@/lib/data';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { success, tick } from '@/lib/haptics';
import { pickPhoto, pickPhotos } from '@/lib/photos';
import type { FridgeItem } from '@/lib/types';
import { space } from '@/theme';
import { lookInside, shopForFridge, useFridge } from './api';
import { Food } from './food';
import { inWords, missing } from './fridge';
import { FridgeView } from './fridge-view';
import { FoodSheet, newFood } from './sheets';

/** The kitchen as a drawing, and what is missing from it. The other side of the shopping list. */
export function Fridge() {
  const { relationshipId } = useCouple();
  const items = useFridge();
  const lists = useLists().data ?? [];
  const { act, busy } = useAction();
  const [looking, setLooking] = useState(false);
  const [editing, setEditing] = useState<FridgeItem | 'new' | null>(null);
  const [asking, setAsking] = useState(false);
  const [saw, setSaw] = useState<{ text: string; note: string | null } | null>(null);
  const premium = usePremium().flow;
  const all = items.data ?? [];
  const out = missing(all, lists);
  const toBuy = out.filter((m) => !m.listed);
  const look = async (photos: ImagePickerAsset[]) => {
    setLooking(true);
    await act(async () => {
      const { reading, changes } = await lookInside(relationshipId, photos);
      setSaw({ text: inWords(reading, changes), note: reading.note });
      success();
    });
    setLooking(false);
  };
  const choose = async (from: 'camera' | 'library') => {
    setAsking(false);
    try {
      const photos = from === 'camera' ? [await pickPhoto('camera')].filter((p) => p !== null) : (await pickPhotos(4)).slice(0, 4);
      if (photos.length) await look(photos);
    } catch (error) { notify(errorMessage(error)); }
  };
  return (
    <>
      {all.length ? <FridgeView items={all} onOpen={setEditing} /> : (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>{([['milk', 100], ['cheese', 50], ['bananas', 0]] as const).map(([p, l]) => <Food key={p} picture={p} level={l} size={64} />)}</View>
          <T>{items.isPending ? 'Loading…' : 'Take a photo of your fridge and Flow draws it here. As food runs out, its colour goes, until only the outline is left.'}</T>
        </Card>
      )}
      {saw ? <Card tint><T>{saw.text}</T>{saw.note ? <T kind="small">{saw.note}</T> : null}<T kind="small">Not quite right? Tap the food to change it.</T></Card> : null}
      {out.length ? (
        <Card>
          <T kind="heading" size={19}>Running out</T>
          <T>{out.map((m) => m.item.name).join(', ')}</T>
          {toBuy.length ? <Button icon="shopping-cart" label={`Put ${toBuy.length === 1 ? 'it' : toBuy.length} on the shopping list`} disabled={busy} onPress={() => void act(() => shopForFridge(relationshipId, toBuy.map((m) => m.item.name))).then((ok) => { if (ok) success(); })} />
            : <T kind="small">On your shopping list. Tick it off there and it fills up here.</T>}
        </Card>
      ) : null}
      {looking ? <T kind="small" style={{ textAlign: 'center' }}>Flow is having a look. That takes up to half a minute.</T> : null}
      <View style={{ gap: space.s }}>
        <Button icon="camera" premium={premium} label={all.length ? 'New photo' : 'Photo of the fridge'} busy={looking} disabled={busy && !looking} onPress={() => { tick(); setAsking(true); }} />
        <Button kind="soft" icon="plus" label="Add something yourself" onPress={() => setEditing('new')} />
      </View>
      {asking ? (
        <Sheet title="Show Flow your fridge" onClose={() => setAsking(false)}>
          <T>Open the door and take it all in one photo. Drawers closed is fine, but Flow can only draw what it sees.</T>
          <Button icon="camera" label="Take a photo" onPress={() => void choose('camera')} />
          <Button kind="soft" icon="image" label="Choose up to 4 photos" onPress={() => void choose('library')} />
          <T kind="small">Freezer, cupboard and fruit bowl work too. The photos aren’t kept.</T>
        </Sheet>
      ) : null}
      {editing ? <FoodSheet start={editing === 'new' ? newFood() : editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
