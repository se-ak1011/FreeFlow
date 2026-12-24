import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Safety } from '@/components/ai';
import { Bullets, Button, Card, Empty, Screen, Section, T } from '@/components/ui';
import { deleteInsight, insights } from '@/features/me/api';
import { useAction, useLive } from '@/lib/data';
import { confirm } from '@/lib/dialogs';

export default function InsightScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const all = useLive(['insights'], insights);
  const { act } = useAction();
  const insight = all.data?.find((i) => i.id === id);
  if (!insight) return <Screen title="Insight" loads={[all]}><Empty text="This insight no longer exists." /></Screen>;
  const r = insight.result;
  return (
    <Screen title="Insight" audience="me" loads={[all]}>
      <Card tint><T kind="label">You asked</T><T>{insight.prompt}</T></Card>
      <Safety text={r.safety} />
      <T>{r.reflection}</T>
      {r.patterns.length ? (
        <Section title="Patterns">
          <Card>{r.patterns.map((p, i) => <View key={i}><T kind="label">{p.pattern}</T><T>{p.evidence}</T></View>)}</Card>
        </Section>
      ) : null}
      {r.emotions.length ? <Section title="Emotions to explore"><Bullets items={r.emotions} /></Section> : null}
      <Section title="Questions for you"><Card><Bullets items={r.questions} /></Card></Section>
      {r.next_step ? <Section title="A small step"><T>{r.next_step}</T></Section> : null}
      <T kind="small">
        {r.entries_found ? `Based on ${r.entries_used === r.entries_found ? '' : `the most recent ${r.entries_used} of `}${r.entries_found} ${r.entries_found === 1 ? 'entry' : 'entries'}. ` : ''}
        Flow can be wrong, and it is no substitute for a therapist or doctor.
      </T>
      <Button label="Write about this" kind="soft" icon="edit-3" onPress={() => router.push({ pathname: '/me/journal/[id]', params: { id: 'new' } })} />
      <Button label="Delete insight" kind="danger" onPress={() => confirm('Delete this insight?', 'This can’t be undone.', 'Delete',
        async () => { if (await act(() => deleteInsight(id))) router.back(); })} />
    </Screen>
  );
}
