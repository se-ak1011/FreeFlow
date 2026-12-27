import { router } from 'expo-router';
import { useState } from 'react';
import { FlowNote, thinking } from '@/components/ai';
import { Chips, Field } from '@/components/forms';
import { Button, Card, Empty, List, Row, Screen, Section } from '@/components/ui';
import { personalInsight } from '@/features/ai/api';
import { insights } from '@/features/me/api';
import { useCouple } from '@/features/account/session';
import { insightStarters } from '@/features/me/content';
import { useAction, useLive } from '@/lib/data';
import { stampLabel } from '@/lib/dates';

const sources = [
  { value: 'none', label: 'Only what I write here' }, { value: 'journal', label: 'My journal' },
  { value: 'reflections', label: 'My reflections' }, { value: 'both', label: 'Journal and reflections' },
] as const;
const periods = [{ value: 7, label: 'Past week' }, { value: 30, label: 'Past month' }, { value: 90, label: 'Past 3 months' }, { value: 365, label: 'Past year' }];

export default function Insights() {
  const { couple } = useCouple();
  const all = useLive(['insights'], insights);
  const [prompt, setPrompt] = useState('');
  const [source, setSource] = useState<(typeof sources)[number]['value']>('none');
  const [days, setDays] = useState(30);
  const { act, busy } = useAction();
  const submit = () => act(async () => {
    const result = await personalInsight({
      prompt, days, include_journal: source === 'journal' || source === 'both', include_reflections: source === 'reflections' || source === 'both',
    });
    setPrompt('');
    router.push({ pathname: '/me/insights/[id]', params: { id: result.id } });
  });
  return (
    <Screen title="Insights" audience="me" loads={[all]}>
      <Card>
        <Field label="What would you like to explore?" multiline value={prompt} onChangeText={setPrompt} maxLength={3000} />
        <Chips options={insightStarters.map((s) => ({ value: s, label: s }))} value={prompt} onChange={setPrompt} />
        <Chips label="What may Flow read?" options={sources} value={source} onChange={setSource} />
        {source !== 'none' ? <Chips label="From when?" options={periods} value={days} onChange={setDays} /> : null}
        <Button premium label={busy ? 'Reflecting…' : 'Explore'} busy={busy} disabled={!prompt.trim()} onPress={submit} />
        <FlowNote>{busy ? thinking : `Sends ${source === 'none' ? 'only your question' : 'your question and the entries you chose'} to Flow. ${couple ? 'Never shared with your partner or used in a bridge.' : 'Nobody else sees it.'}`}</FlowNote>
      </Card>
      <Section title="Earlier insights">
        {all.data?.length ? (
          <List>{all.data.map((i) => <Row key={i.id} icon="compass" title={i.prompt.slice(0, 80)} detail={stampLabel(i.created_at)} href={{ pathname: '/me/insights/[id]', params: { id: i.id } }} />)}</List>
        ) : <Empty text="Your insights will be kept here." />}
      </Section>
    </Screen>
  );
}
