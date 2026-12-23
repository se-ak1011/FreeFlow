import { router } from 'expo-router';
import { useState } from 'react';
import { AiNote, thinking } from '@/components/ai';
import { Chips, Field } from '@/components/forms';
import { Button, Card } from '@/components/ui';
import { interpret } from '@/features/ai/api';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import type { Direction } from '@/lib/types';

/** Asks the interpreter and opens the answer. `short` leaves out the extras, for the dashboard. */
export function InterpreterForm({ short }: { short?: boolean }) {
  const { partner, partnerName } = useCouple();
  const [direction, setDirection] = useState<Direction>('outgoing');
  const [message, setMessage] = useState('');
  const [context, setContext] = useState('');
  const { act, busy } = useAction();
  const outgoing = direction === 'outgoing';
  const submit = () => act(async () => {
    const result = await interpret({ direction, message, context });
    setMessage('');
    setContext('');
    router.push({ pathname: '/us/interpreter/[id]', params: { id: result.id } }, { withAnchor: true });
  });
  return (
    <Card>
      <Chips options={[{ value: 'outgoing', label: short ? 'I want to say' : 'I want to say something' }, { value: 'incoming', label: `${partner?.display_name ?? 'My partner'} said${short ? '' : ' something'}` }] as const}
        value={direction} onChange={setDirection} />
      <Field label={outgoing ? 'What are you trying to say?' : 'What did they say?'} multiline value={message} onChangeText={setMessage} maxLength={6000} style={{ minHeight: short ? 76 : 150 }}
        hint={short ? undefined : outgoing ? 'A message, a thought or a messy explanation. It doesn’t have to be good.' : 'Paste or write it as closely as you can remember.'} />
      {short ? null : <Field label="What’s going on around it? (optional)" multiline value={context} onChangeText={setContext} maxLength={3000} style={{ minHeight: 80 }} />}
      <Button label={busy ? 'Reading carefully…' : 'Interpret'} busy={busy} disabled={!message.trim()} onPress={submit} />
      <AiNote>{busy ? thinking : `Sends this text and both communication profiles to Anthropic’s AI. ${partnerName === 'your partner' ? 'Your partner' : partnerName} isn’t notified.`}</AiNote>
    </Card>
  );
}
