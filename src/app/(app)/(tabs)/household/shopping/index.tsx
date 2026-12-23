import { useState } from 'react';
import { Field, Sheet } from '@/components/forms';
import { Button, Empty, List, Row, Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { saveList, shoppingLists } from '@/features/home/api';
import { useAction, useLive } from '@/lib/data';

export default function ShoppingLists() {
  const { relationshipId } = useCouple();
  const lists = useLive(['shopping'], shoppingLists);
  const [name, setName] = useState<string | null>(null);
  const { act, busy } = useAction();
  return (
    <>
      <Screen title="Shopping lists" audience="both" loads={[lists]}>
        {lists.data?.length ? (
          <List>
            {lists.data.map((list) => {
              const open = list.shopping_items.filter((i) => !i.purchased_at).length;
              return <Row key={list.id} icon="shopping-bag" title={list.name} detail={open ? `${open} to buy` : 'Nothing left to buy'}
                href={{ pathname: '/household/shopping/[id]', params: { id: list.id } }} />;
            })}
          </List>
        ) : <Empty text="Make a list for groceries, the hardware store or anything else you buy together." />}
        <Button label="New list" icon="plus" onPress={() => setName('')} />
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
