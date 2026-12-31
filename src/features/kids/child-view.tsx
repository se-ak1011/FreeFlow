import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Chips } from '@/components/forms';
import { Button, Card, List, Row, T } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { space } from '@/theme';
import { faceOf } from './animals';
import { useChildren } from './api';
import { Preview } from './preview';
import { useStartKids } from './start';

/** What a child sees, as it is right now, and handing the phone over. */
export function ChildView() {
  const { relationshipId } = useMine();
  const children = useChildren().data ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  const child = children.find((c) => c.id === chosen) ?? children[0];
  const { start, sheet } = useStartKids();
  return (
    <View style={{ gap: space.l }}>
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
          <T>Things to learn in English and Spanish, games, colouring, and your own videos and photos.</T>
          <Button icon="plus" label="Set it up" onPress={() => router.push('/kids-setup')} />
        </Card>
      )}
      {sheet}
    </View>
  );
}
