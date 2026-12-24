import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { FlowNote, Safety, thinking } from '@/components/ai';
import { Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Bullets, Button, Card, Empty, Screen, Section, T } from '@/components/ui';
import { useUnsavedGuard } from '@/components/unsaved';
import { clarify, summariseConversation } from '@/features/ai/api';
import { useCouple } from '@/features/account/session';
import { conversation, deleteConversation, saveAnswers, sendMessage, setConversationDone, submissions } from '@/features/us/api';
import { stageOf } from '@/features/us/status';
import { useAction, useLive } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import type { Clarification, Conversation, ConversationMessage, ConversationResponse, ConversationSummary } from '@/lib/types';
import { space } from '@/theme';

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, partner, partnerName } = useCouple();
  const query = useLive(['conversation', id], () => conversation(id), 8000);
  const submitted = useLive(['submissions'], submissions, 8000);
  const { act } = useAction();
  const talk = query.data?.row;
  if (!talk) return <Screen title="Conversation" loads={[query]}><Empty text="This conversation no longer exists." /></Screen>;

  const stage = stageOf(id, submitted.data ?? [], me.id);
  const mine = query.data!.responses.find((r) => r.user_id === me.id);
  const partnerDone = submitted.data?.some((s) => s.activity_id === id && s.user_id !== me.id);
  return (
    <Screen title={talk.title} locked={stage !== 'together'} loads={[query, submitted]}
      audience={stage === 'together' ? 'both' : `Hidden from ${partnerName} until you have both shared`}>
      {stage === 'answer' ? (
        <Answer talk={talk} saved={mine} />
      ) : stage === 'waiting' ? (
        <>
          <Card tint>
            <T kind="heading">Your answers are in</T>
            <T>{partner ? `You’ll both see everything once ${partnerName} has shared too.` : 'Once your partner joins and answers, you can read both here.'}</T>
          </Card>
          <Answers talk={talk} responses={query.data!.responses} />
        </>
      ) : (
        <Together talk={talk} responses={query.data!.responses} messages={query.data!.messages} />
      )}
      {talk.created_by === me.id && !partnerDone ? (
        <Button label="Delete conversation" kind="danger" onPress={() => confirm('Delete this conversation?', 'It will disappear for both of you.', 'Delete',
          async () => { if (await act(() => deleteConversation(id))) router.back(); })} />
      ) : null}
    </Screen>
  );
}

function Answer({ talk, saved }: { talk: Conversation; saved?: ConversationResponse }) {
  const { me, partnerName, relationshipId } = useCouple();
  const [answers, setAnswers] = useState(() => talk.questions.map((_, i) => saved?.answers[i] ?? ''));
  const [dirty, setDirty] = useState(false);
  const [help, setHelp] = useState<{ index: number; result: Clarification } | null>(null);
  const [asking, setAsking] = useState<number | null>(null);
  const saving = useAction();
  const ai = useAction();
  useUnsavedGuard(dirty);

  const set = (index: number, text: string) => { setDirty(true); setAnswers((a) => a.map((v, i) => (i === index ? text : v))); };
  const save = async (submit: boolean) => {
    if (await saving.act(() => saveAnswers(relationshipId, talk.id, me.id, answers.map((a) => a.trim()), submit))) setDirty(false);
  };
  const ask = async (index: number) => {
    setAsking(index);
    await ai.act(async () => setHelp({ index, result: await clarify(talk.questions[index], answers[index]) }));
    setAsking(null);
  };
  return (
    <>
      <T>Answer for yourself first. {partnerName === 'your partner' ? 'Your partner' : partnerName} gets the same questions.</T>
      {talk.questions.map((question, i) => (
        <View key={i} style={{ gap: space.s }}>
          <Field label={question} multiline value={answers[i]} onChangeText={(v) => set(i, v)} maxLength={4000} />
          {answers[i].trim() ? (
            <Button label={asking === i ? thinking : 'Help me say this clearly'} kind="plain" icon="feather" busy={asking === i} disabled={ai.busy && asking !== i} onPress={() => ask(i)} />
          ) : null}
        </View>
      ))}
      <FlowNote>Help sends that one question and answer, and your partner’s communication profile, to Flow.</FlowNote>
      <Button label="Share my answers" busy={saving.busy} disabled={!answers.some((a) => a.trim())}
        onPress={() => confirm('Share your answers?', `You can’t change them afterwards. ${partnerName === 'your partner' ? 'Your partner' : partnerName} sees them once you have both shared.`, 'Share', () => void save(true))} />
      <Button label="Save for later" kind="soft" disabled={!dirty} onPress={() => save(false)} />
      {help ? (
        <Sheet title="A clearer version" onClose={() => setHelp(null)}>
          <Safety text={help.result.safety} />
          <View><T kind="label">What you seem to be saying</T><T>{help.result.meaning}</T></View>
          <Card tint><T>{help.result.clearer}</T></Card>
          {help.result.watch_for ? <View><T kind="label">What could be misread</T><T>{help.result.watch_for}</T></View> : null}
          <Button label="Use this version" onPress={() => { set(help.index, help.result.clearer); setHelp(null); }} />
          <Button label="Keep my own words" kind="plain" onPress={() => setHelp(null)} />
        </Sheet>
      ) : null}
    </>
  );
}

function Answers({ talk, responses }: { talk: Conversation; responses: ConversationResponse[] }) {
  const colors = useColors();
  const { me, nameOf } = useCouple();
  const ordered = [...responses].sort((a) => (a.user_id === me.id ? -1 : 1));
  return (
    <Section title="Answers">
      {talk.questions.map((question, i) => (
        <Card key={i}>
          <T kind="label">{question}</T>
          {ordered.map((r) => (
            <View key={r.user_id}>
              <T kind="small">{nameOf(r.user_id)}</T>
              <T color={r.answers[i] ? undefined : colors.muted}>{r.answers[i] || 'No answer'}</T>
            </View>
          ))}
        </Card>
      ))}
    </Section>
  );
}

function Summary({ summary }: { summary: ConversationSummary }) {
  const colors = useColors();
  return (
    <>
      <Safety text={summary.safety} />
      <Card>
        <T kind="label">Where you agree</T>
        {summary.agreements.length ? <Bullets items={summary.agreements} /> : <T color={colors.muted}>No clear agreement in these answers yet.</T>}
      </Card>
      {summary.differences.map((d, i) => (
        <Card key={i}>
          <T kind="label">Where you differ: {d.topic}</T>
          {d.views.map((v, j) => <View key={j}><T kind="small">{v.name}</T><T>{v.view}</T></View>)}
        </Card>
      ))}
      {summary.unspoken.length ? <Card><T kind="label">Still open</T><Bullets items={summary.unspoken} /></Card> : null}
      <Card tint><T kind="label">Try next</T><T>{summary.next_step}</T></Card>
    </>
  );
}

function Together({ talk, responses, messages }: { talk: Conversation; responses: ConversationResponse[]; messages: ConversationMessage[] }) {
  const colors = useColors();
  const { nameOf, relationshipId } = useCouple();
  const [text, setText] = useState('');
  const sending = useAction();
  const ai = useAction();
  const status = useAction();
  const done = Boolean(talk.completed_at);
  return (
    <>
      <Answers talk={talk} responses={responses} />
      <Section title="Agreement and differences">
        {talk.summary ? <Summary summary={talk.summary} /> : <T color={colors.muted}>Get an even-handed overview of where you agree and where you differ. You both see the same one.</T>}
        <Button label={ai.busy ? 'Comparing your answers…' : talk.summary ? 'Update with the discussion' : 'Compare our answers'} kind="soft" busy={ai.busy}
          onPress={() => ai.act(() => summariseConversation(talk.id))} />
        <FlowNote>{ai.busy ? thinking : 'Sends your answers and this discussion to Flow.'}</FlowNote>
      </Section>
      <Section title="Talk about it">
        {messages.length ? (
          <Card>{messages.map((m) => <View key={m.id}><T kind="small">{nameOf(m.author_id)}</T><T>{m.body}</T></View>)}</Card>
        ) : <Empty text="React to each other’s answers here, or put the phones away and talk." />}
        {done ? null : (
          <>
            <Field label="Your message" multiline value={text} onChangeText={setText} maxLength={4000} style={{ minHeight: 80 }} />
            <Button label="Send" icon="send" busy={sending.busy} disabled={!text.trim()}
              onPress={async () => { if (await sending.act(() => sendMessage(relationshipId, talk.id, text.trim()))) setText(''); }} />
          </>
        )}
      </Section>
      <Button label={done ? 'Reopen conversation' : 'Mark as finished'} kind="soft" busy={status.busy} onPress={() => status.act(() => setConversationDone(talk.id, !done))} />
    </>
  );
}
