import { router } from 'expo-router';
import { useState } from 'react';
import { Field, Sheet } from '@/components/forms';
import { Button, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { startBridge } from './api';

export const openBridge = (id: string) => router.push({ pathname: '/us/bridges/[id]', params: { id } }, { withAnchor: true });

/** Starts a bridge with a few words that both will see. */
export function StartBridge({ onClose }: { onClose: () => void }) {
  const { partnerName, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [topic, setTopic] = useState('');
  const start = () => act(async () => {
    const id = await startBridge(relationshipId, topic.trim());
    onClose();
    openBridge(id);
  });
  return (
    <Sheet title="Start a bridge" onClose={onClose}>
      <T>You each write your own side of something that happened. Flow helps you meet in the middle, without taking sides.</T>
      <Field label="What is it about?" hint={`A few neutral words, such as “Saturday evening”. ${partnerName} will see these.`} value={topic} onChangeText={setTopic} maxLength={80} onSubmitEditing={() => { if (topic.trim()) void start(); }} />
      <Button label="Write my side" busy={busy} disabled={!topic.trim()} onPress={start} />
    </Sheet>
  );
}
