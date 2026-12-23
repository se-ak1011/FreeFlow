import { router } from 'expo-router';
import { useState } from 'react';
import { Field, Sheet } from '@/components/forms';
import { Button, Empty, List, Row, Screen, Section } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { conversations, startConversation, submissions } from '@/features/us/api';
import { topics } from '@/features/us/content';
import { stageOf } from '@/features/us/status';
import { useAction, useLive } from '@/lib/data';
import { stampLabel } from '@/lib/dates';

export default function Conversations() {
  const { me, partnerName, relationshipId } = useCouple();
  const all = useLive(['conversations'], conversations);
  const submitted = useLive(['submissions'], submissions);
  const [custom, setCustom] = useState<{ title: string; questions: string } | null>(null);
  const { act, busy } = useAction();

  const start = (title: string, questions: string[]) => act(async () => {
    const id = await startConversation(relationshipId, title, questions);
    setCustom(null);
    router.push({ pathname: '/us/conversations/[id]', params: { id } });
  });
  const stageText = { answer: 'Your answers are still open', waiting: `Waiting for ${partnerName}`, together: 'Ready to read together' };
  const open = (all.data ?? []).filter((c) => !c.completed_at);
  const done = (all.data ?? []).filter((c) => c.completed_at);
  const customQuestions = custom?.questions.split('\n').map((q) => q.trim()).filter(Boolean) ?? [];

  return (
    <>
      <Screen title="Guided conversations" audience="Answers open to you both at the same time" loads={[all, submitted]}>
        {open.length ? (
          <Section title="Open">
            <List>
              {open.map((c) => <Row key={c.id} icon="message-square" title={c.title} detail={stageText[stageOf(c.id, submitted.data ?? [], me.id)]}
                href={{ pathname: '/us/conversations/[id]', params: { id: c.id } }} />)}
            </List>
          </Section>
        ) : null}
        <Section title="Start a conversation">
          <List>{topics.map((t) => <Row key={t.title} title={t.title} detail={t.questions[0]} onPress={() => start(t.title, t.questions)} />)}</List>
          <Button label="Choose your own topic" kind="soft" icon="edit-3" onPress={() => setCustom({ title: '', questions: '' })} />
        </Section>
        <Section title="Finished">
          {done.length ? (
            <List>{done.map((c) => <Row key={c.id} title={c.title} detail={stampLabel(c.completed_at!)} href={{ pathname: '/us/conversations/[id]', params: { id: c.id } }} />)}</List>
          ) : <Empty text="Conversations you finish stay here to look back on." />}
        </Section>
      </Screen>
      {custom ? (
        <Sheet title="Your own topic" onClose={() => setCustom(null)}>
          <Field label="Topic" value={custom.title} onChangeText={(title) => setCustom({ ...custom, title })} maxLength={200} />
          <Field label="Questions" hint="One per line. You will both answer them." multiline value={custom.questions} onChangeText={(questions) => setCustom({ ...custom, questions })} maxLength={3000} />
          <Button label="Start" busy={busy} disabled={!custom.title.trim() || !customQuestions.length || customQuestions.length > 12}
            onPress={() => start(custom.title.trim(), customQuestions)} />
        </Sheet>
      ) : null}
    </>
  );
}
