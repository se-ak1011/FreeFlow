import { router } from 'expo-router';
import { useState } from 'react';
import { AiNote, thinking } from '@/components/ai';
import { Chips, Field } from '@/components/forms';
import { Button, Card, Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { interpret } from '@/features/ai/api';
import { useCouple } from '@/features/account/session';
import { communicationProfiles, interpretations } from '@/features/us/api';
import { useAction, useLive } from '@/lib/data';
import { stampLabel } from '@/lib/dates';
import type { Direction } from '@/lib/types';

export default function Interpreter() {
  const { me, partner, partnerName, nameOf } = useCouple();
  const history = useLive(['interpretations'], interpretations);
  const profiles = useLive(['profiles'], communicationProfiles);
  const [direction, setDirection] = useState<Direction>('outgoing');
  const [message, setMessage] = useState('');
  const [context, setContext] = useState('');
  const { act, busy } = useAction();
  const outgoing = direction === 'outgoing';
  const missing = [
    !profiles.data?.some((p) => p.user_id === me.id) && 'you',
    partner && !profiles.data?.some((p) => p.user_id === partner.id) && partner.display_name,
  ].filter(Boolean);

  const submit = () => act(async () => {
    const result = await interpret({ direction, message, context });
    setMessage('');
    setContext('');
    router.push({ pathname: '/us/interpreter/[id]', params: { id: result.id } });
  });

  return (
    <Screen locked title="Interpreter" audience="Private to you until you share a result" loads={[history, profiles]}>
      <Card>
        <Chips options={[{ value: 'outgoing', label: 'I want to say something' }, { value: 'incoming', label: `${partner?.display_name ?? 'My partner'} said something` }] as const}
          value={direction} onChange={setDirection} />
        <Field label={outgoing ? 'What are you trying to say?' : 'What did they say?'} multiline value={message} onChangeText={setMessage} maxLength={6000} style={{ minHeight: 150 }}
          hint={outgoing ? 'A message, a thought or a messy explanation. It doesn’t have to be good.' : 'Paste or write it as closely as you can remember.'} />
        <Field label="What’s going on around it? (optional)" multiline value={context} onChangeText={setContext} maxLength={3000} style={{ minHeight: 80 }} />
        <Button label={busy ? 'Reading carefully…' : 'Interpret'} busy={busy} disabled={!message.trim()} onPress={submit} />
        <AiNote>{busy ? thinking : `Sends this text and both communication profiles to Anthropic’s AI. ${partnerName === 'your partner' ? 'Your partner' : partnerName} isn’t notified.`}</AiNote>
      </Card>
      {profiles.data && missing.length ? (
        <T kind="small">No communication profile yet for {missing.join(' and ')}. The interpreter works without it, but says less about how things may land.</T>
      ) : null}
      <Section title="Earlier">
        {history.data?.length ? (
          <List>
            {history.data.map((i) => (
              <Row key={i.id} icon={i.direction === 'outgoing' ? 'arrow-up-right' : 'arrow-down-left'} title={i.message.slice(0, 70)}
                detail={`${stampLabel(i.created_at)}${i.author_id !== me.id ? `, shared by ${nameOf(i.author_id)}` : i.shared ? ', shared' : ''}`}
                href={{ pathname: '/us/interpreter/[id]', params: { id: i.id } }} />
            ))}
          </List>
        ) : <Empty text="Your interpretations will be kept here." />}
      </Section>
    </Screen>
  );
}
