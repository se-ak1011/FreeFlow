import { useState } from 'react';
import { View } from 'react-native';
import { TimeField } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useAction } from '@/lib/data';
import type { Child, KidWant } from '@/lib/types';
import { space } from '@/theme';
import { answerWant } from './api';
import { freeTime, type Block } from './plan';

/** What a child would like to do today, for a parent to answer. Suggests a time with room for it. */
export function Asked({ want, items, slots, after }: { want: KidWant; items: Child[]; slots: Block[]; after: number }) {
  const { act, busy } = useAction();
  const [at, setAt] = useState<string | null>(null);
  const name = items.find((c) => c.id === want.child_id)?.name ?? 'One of the kids';
  return (
    <View style={{ gap: space.s }}>
      <View><T kind="label">{`${name} would like: ${want.title}`}</T><T kind="small">Today, if there is time</T></View>
      {at ? <TimeField label="When?" value={at} onChange={setAt} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {at ? <Button small label={`Yes, at ${at}`} disabled={busy} onPress={() => void act(() => answerWant(want.id, 'yes', at))} />
          : <Button small label="Yes, choose a time" disabled={busy} onPress={() => setAt(freeTime(slots, after))} />}
        <Button small kind="soft" label="Not today" disabled={busy} onPress={() => void act(() => answerWant(want.id, 'no', null))} />
      </View>
    </View>
  );
}
