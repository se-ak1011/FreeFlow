import { use, useState } from 'react';
import { View } from 'react-native';
import { Field, Sheet } from '@/components/forms';
import { Button, Empty, Icon, Inline, List, Row, Screen, T, useAccent } from '@/components/ui';
import { Ring } from '@/components/ring';
import { shopFar } from '@/features/home/shop';
import { useCouple } from '@/features/account/session';
import { FridgeOffer } from '@/features/fridge/choice';
import { Fridge } from '@/features/fridge/page';
import { saveList, shoppingLists } from '@/features/home/api';
import { useAction, useLive } from '@/lib/data';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { ShoppingList } from './[id]';

export default function ShoppingLists() {
  const { relationshipId, settings } = useCouple();
  const fridge = settings.style.shop === 'fridge';
  const lists = useLive(['shopping'], shoppingLists);
  const [name, setName] = useState<string | null>(null);
  // On Home a list unfolds too, and an only one is simply there.
  const inline = use(Inline);
  const accent = useAccent();
  const [chosen, setChosen] = useState<string | null>(null);
  const unfolded = inline ? chosen ?? (!fridge && lists.data?.length === 1 ? lists.data[0].id : null) : null;
  const { act, busy } = useAction();
  return (
    <>
      <Screen title={fridge ? 'Fridge' : 'Shopping lists'} audience={useCouple().audience} loads={[lists]}>
        {fridge ? <><Fridge /><T kind="heading">Shopping lists</T></> : <FridgeOffer />}
        {lists.data?.length ? (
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
        ) : <Empty text="Make a list for groceries, the hardware store or anything else you buy." />}
        <Button label="New list" kind={fridge ? 'soft' : 'solid'} icon="plus" onPress={() => setName('')} />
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
