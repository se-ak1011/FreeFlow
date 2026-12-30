import { router, useLocalSearchParams } from 'expo-router';
import { use, useState } from 'react';
import { Field, Sheet } from '@/components/forms';
import { Button, Card, Checkbox, Empty, Inline, List, Row, Screen, Section } from '@/components/ui';
import { Far } from '@/features/dashboard/household-cards';
import { shopFar, whyOf } from '@/features/home/shop';
import { useCouple } from '@/features/account/session';
import { clearPurchased, deleteItem, deleteList, saveItem, saveList, setPurchased, shoppingLists, showPurchased } from '@/features/home/api';
import { mark, useAction, useLive } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import type { ShoppingItem } from '@/lib/types';

export default function ShoppingListScreen() {
  return <ShoppingList id={useLocalSearchParams<{ id: string }>().id} />;
}

export function ShoppingList({ id }: { id: string }) {
  const inline = use(Inline);
  const { relationshipId, audience, forGood } = useCouple();
  const lists = useLive(['shopping'], shoppingLists, 8000);
  const list = lists.data?.find((l) => l.id === id);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const { act, busy } = useAction();

  const add = async () => {
    if (name.trim() && (await act(() => saveItem(relationshipId, { list_id: id, name: name.trim(), quantity: '' })))) setName((now) => (now === name ? '' : now)); // Keeps what is already being typed next.
  };
  const row = (item: ShoppingItem) => {
    const done = Boolean(item.purchased_at);
    return <Row key={item.id} title={item.name} detail={[item.quantity, whyOf(item.why)].filter(Boolean).join(', ') || undefined} done={done} onPress={() => setEditing(item)}
      right={<Checkbox checked={done} label={`${done ? 'Put back' : 'Bought'} ${item.name}`} onPress={() => void mark(() => setPurchased(item.id, !done), () => showPurchased(item.id, !done))} />} />;
  };
  const items = list?.shopping_items ?? [];
  const open = items.filter((i) => !i.purchased_at);
  const bought = items.filter((i) => i.purchased_at);
  const far = shopFar(items);

  return (
    <>
      <Screen title={list?.name ?? 'Shopping list'} audience={inline ? undefined : audience} loads={[lists]}>
        {list ? (
          <>
            <Field label="Add an item" value={name} onChangeText={setName} onSubmitEditing={add} submitBehavior="submit" returnKeyType="done" maxLength={200} />
            <Button label="Add" icon="plus" kind="soft" busy={busy} disabled={!name.trim()} onPress={add} />
            {far ? <Card><Far {...far} size={64} /></Card> : null}
            {open.length ? <List>{open.map(row)}</List> : <Empty text="Nothing left to buy." />}
            {bought.length ? (
              <Section title="In the basket">
                <List>{bought.map(row)}</List>
                <Button label="Clear bought items" kind="plain" onPress={() => act(() => clearPurchased(id))} />
              </Section>
            ) : null}
            <Button label="Rename list" kind="plain" onPress={() => setRenaming(list.name)} />
            <Button label="Delete list" kind="danger" onPress={() => confirm('Delete this list?', `Its items go too. ${forGood}`, 'Delete',
              async () => { if (await act(() => deleteList(id)) && !inline) router.back(); })} />
          </>
        ) : <Empty text="This list no longer exists." />}
      </Screen>
      {editing ? (
        <Sheet title="Edit item" onClose={() => setEditing(null)}>
          <Field label="Item" value={editing.name} onChangeText={(v) => setEditing({ ...editing, name: v })} maxLength={200} />
          <Field label="Quantity" placeholder="2 packs" value={editing.quantity} onChangeText={(v) => setEditing({ ...editing, quantity: v })} maxLength={60} />
          <Button label="Save item" busy={busy} disabled={!editing.name.trim()} onPress={async () => {
            const { id: itemId, name: itemName, quantity } = editing;
            if (await act(() => saveItem(relationshipId, { id: itemId, list_id: id, name: itemName.trim(), quantity: quantity.trim() }))) setEditing(null);
          }} />
          <Button label="Remove item" kind="danger" onPress={async () => { if (await act(() => deleteItem(editing.id))) setEditing(null); }} />
        </Sheet>
      ) : null}
      {renaming !== null ? (
        <Sheet title="Rename list" onClose={() => setRenaming(null)}>
          <Field label="Name" value={renaming} onChangeText={setRenaming} maxLength={100} />
          <Button label="Save name" busy={busy} disabled={!renaming.trim()}
            onPress={async () => { if (await act(() => saveList(relationshipId, { id, name: renaming.trim() }))) setRenaming(null); }} />
        </Sheet>
      ) : null}
    </>
  );
}
