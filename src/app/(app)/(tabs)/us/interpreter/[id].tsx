import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Safety } from '@/components/ai';
import { Bullets, Button, Card, Empty, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { deleteInterpretation, interpretation, shareInterpretation } from '@/features/us/api';
import { useAction, useLive } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import { space } from '@/theme';

const certainty = { stated: 'Said directly', likely: 'Likely', possible: 'Possible' };

export default function InterpretationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, partner, partnerName, nameOf } = useCouple();
  const query = useLive(['interpretation', id], () => interpretation(id));
  const { act, busy } = useAction();
  const item = query.data;
  if (!item) return <Screen title="Interpretation" loads={[query]}><Empty text="This interpretation is no longer available." /></Screen>;

  const mine = item.author_id === me.id;
  const r = item.result;
  return (
    <Screen title="Interpretation" loads={[query]}
      audience={!mine ? `Shared by ${nameOf(item.author_id)}` : item.shared ? `Shared with ${partnerName}` : 'me'}>
      <Card tint>
        <T kind="label">{item.direction === 'outgoing' ? (mine ? 'You wrote' : `${nameOf(item.author_id)} wrote`) : 'The message received'}</T>
        <T>{item.message}</T>
      </Card>
      <Safety text={r.safety} />

      <Section title="What is being communicated"><T>{r.meaning}</T></Section>

      <Section title="Facts, readings and assumptions">
        <Card>
          {([['What the text says', r.facts], ['What it could mean', r.interpretations], ['What nobody knows for sure', r.assumptions]] as const)
            .filter(([, items]) => items.length)
            .map(([label, items]) => (
              <View key={label} style={{ gap: space.s }}>
                <T kind="label">{label}</T>
                <Bullets items={items} />
              </View>
            ))}
        </Card>
      </Section>

      {r.emotions.length ? (
        <Section title="Emotional context">
          <Card>
            {r.emotions.map((e, i) => (
              <View key={i}>
                <T kind="label">{e.feeling}</T>
                <T kind="small">{certainty[e.certainty]}</T>
                <T>{e.basis}</T>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="How it might be received"><T>{r.reception}</T></Section>

      {r.misunderstandings.length ? (
        <Section title="Where it could go wrong">
          {r.misunderstandings.map((m, i) => (
            <Card key={i}>
              <View><T kind="label">Meant</T><T>{m.intended}</T></View>
              <View><T kind="label">Heard</T><T>{m.perceived}</T></View>
            </Card>
          ))}
        </Section>
      ) : null}

      {r.not_overlooked.length ? (
        <Section title="What should not be overlooked"><Card tint><Bullets items={r.not_overlooked} /></Card></Section>
      ) : null}

      {r.clearer.length ? (
        <Section title={item.direction === 'outgoing' ? 'Clearer ways to say it' : 'Ways to respond'}>
          {r.clearer.map((c, i) => (
            <Card key={i}>
              <T kind="label">{c.approach}</T>
              <T selectable>{c.text}</T>
            </Card>
          ))}
          <T kind="small">Press and hold the text to copy it.</T>
        </Section>
      ) : null}

      <T kind="small">Flow can be wrong. It only knows this text and your profiles, not what really happened.</T>

      {mine ? (
        <>
          {partner && !r.safety ? (
            <Button label={item.shared ? 'Stop sharing' : `Share with ${partnerName}`} kind="soft" icon={item.shared ? 'lock' : 'share'} busy={busy}
              onPress={() => act(() => shareInterpretation(id, !item.shared))} />
          ) : null}
          <Button label="Delete" kind="danger" onPress={() => confirm('Delete this interpretation?', 'This can’t be undone.', 'Delete',
            async () => { if (await act(() => deleteInterpretation(id))) router.back(); })} />
        </>
      ) : null}
    </Screen>
  );
}
