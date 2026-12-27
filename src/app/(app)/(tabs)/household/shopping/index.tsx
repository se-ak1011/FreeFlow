import { use, useState } from 'react';
import { View } from 'react-native';
import { Field, Segments, Sheet } from '@/components/forms';
import { Button, Empty, Icon, Inline, List, Row, Screen, useAccent } from '@/components/ui';
import { Ring } from '@/components/ring';
import { shopFar } from '@/features/home/shop';
import { useCouple, useSettings } from '@/features/account/session';
import { Fridge } from '@/features/fridge/page';
import { saveList, shoppingLists } from '@/features/home/api';
import { useAction, useLive } from '@/lib/data';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { ShoppingList } from './[id]';

const ways = [{ value: 'list', label: 'List' }, { value: 'fridge', label: 'Fridge' }] as const;

export default function ShoppingLists() {
  const { relationshipId } = useCouple();
  const { settings, change } = useSettings();
  const shop = settings.style.shop ?? 'list';
  const lists = useLive(['shopping'], shoppingLists);
  const [name, setName] = useState<string | null>(null);
  // On Home a list unfolds too, and an only one is simply there.
  const inline = use(Inline);
  const accent = useAccent();
  const [chosen, setChosen] = useState<string | null>(null);
  const unfolded = inline ? chosen ?? (lists.data?.length === 1 ? lists.data[0].id : null) : null;
  const { act, busy } = useAction();
  return (
    <>
      <Screen title={shop === 'fridge' ? 'Fridge' : 'Shopping lists'} audience="both" loads={[lists]}>
        <Segments name="List or fridge" options={ways} value={shop} onChange={(way) => void change({ style: { ...settings.style, shop: way } })} />
        {shop === 'fridge' ? <Fridge /> : null}
        {shop === 'fridge' ? null : lists.data?.length ? (
          <List>
            {lists.data.map((list) => {
              const open = list.shopping_items.filter((i) => !i.purchased_at).length;
              const far = shopFar(list.shopping_items);
              const ring = far ? <Ring {...far} label={`${list.name}: ${far.done} of ${far.total} bought`} /> : undefined;
              const props = { icon: 'shopping-bag', title: list.name, detail: open ? `${open} to buy` : 'Nothing left to buy' } as const;
              if (!inline) return <Row key={list.id} right={ring} {...props} href={{ pathname: '/household/shopping/[id]', params: { id: list.id } }} />;
              const here = unfolded === list.id;
              return (
                <View key={list.id}>
                  <Row {...props} onPress={() => { tick(); setChosen(here ? '' : list.id); }} right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>{ring}<Icon name={here ? 'chevron-up' : 'chevron-down'} size={18} color={accent.strong} /></View>} />
                  {here ? <View style={{ paddingVertical: space.m }}><ShoppingList id={list.id} /></View> : null}
                </View>
              );
            })}
          </List>
        ) : <Empty text="Make a list for groceries, the hardware store or anything else you buy together." />}
        {shop === 'fridge' ? null : <Button label="New list" icon="plus" onPress={() => setName('')} />}
      </Screen>
      {name !== null ? (
        <Sheet title="New list" onClose={() => setName(null)}>
          <Field label="Name" placeholder="Groceries" value={name} onChangeText={setName} maxLength={100} />
          <Button label="Create list" busy={busy} disabled={!name.trim()}
            onPress={async () => { if (await act(() => saveList(relationshipId, { name: name.trim() }))) setName(null); }} />
        </Sheet>
      ) : null}
    </>
  );
}
