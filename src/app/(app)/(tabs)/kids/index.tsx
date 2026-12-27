import { router } from 'expo-router';
import { useState } from 'react';
import { Chips } from '@/components/forms';
import { Button, Card, List, Row, Screen, T } from '@/components/ui';
import { AccountButton } from '@/components/account-button';
import { useCouple } from '@/features/account/session';
import { useChildren, useKidBalances, useKidItems } from '@/features/kids/api';
import { faceOf } from '@/features/kids/animals';
import { Preview } from '@/features/kids/preview';
import { Waiting } from '@/features/kids/rewards';
import { useStartKids } from '@/features/kids/start';

/** For parents: what a child sees, as it is right now, and what waits for an answer. */
export default function Kids() {
  const { relationshipId } = useCouple();
  const all = useChildren();
  const children = all.data ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  const child = children.find((c) => c.id === chosen) ?? children[0];
  const { start, sheet } = useStartKids();
  return (
    <Screen root title="Kids" audience="both" action={<AccountButton />} loads={[all, useKidItems(), useKidBalances()]}>
      <Waiting items={children} />
      {children.length > 1 ? <Chips options={children.map((c) => ({ value: c.id, label: `${faceOf(c.animal)} ${c.name}` }))} value={child.id} onChange={setChosen} /> : null}
      {child ? (
        <>
          <Preview key={child.id} child={child} relationshipId={relationshipId} />
          <Button icon="play" label={`Hand this phone to ${child.name}`} onPress={() => start(child.id)} />
          <List><Row icon="sliders" title="Set up" detail="Videos, photos, jobs, points and their tablet" href="/kids-setup" /></List>
        </>
      ) : (
        <Card>
          <T kind="heading">A safe corner of the app</T>
          <T>Your own videos and photos, colouring and a coin game, for the kids.</T>
          <Button icon="plus" label="Set it up" onPress={() => router.push('/kids-setup')} />
        </Card>
      )}
      {sheet}
    </Screen>
  );
}
