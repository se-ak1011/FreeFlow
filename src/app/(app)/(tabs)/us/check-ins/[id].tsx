import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Field, Scale } from '@/components/forms';
import { useColors } from '@/components/look';
import { Bullets, Button, Card, Empty, Screen, Section, T } from '@/components/ui';
import { useUnsavedGuard } from '@/components/unsaved';
import { useCouple } from '@/features/account/session';
import { checkInResponses, checkIns, deleteCheckIn, goals, saveCheckIn, submissions, type CheckInDraft } from '@/features/us/api';
import { stageOf } from '@/features/us/status';
import { nudgeSeen } from '@/features/us/use-nudge';
import { useAction, useLive } from '@/lib/data';
import { stampLabel } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import type { CheckInResponse } from '@/lib/types';

const scales = [
  { key: 'feeling', label: 'How do you feel about us right now?', low: 'Struggling', high: 'Great' },
  { key: 'heard', label: 'Do you feel heard?', low: 'Not at all', high: 'Completely' },
  { key: 'supported', label: 'Do you feel supported?', low: 'Not at all', high: 'Completely' },
] as const;
const questions = [
  { key: 'appreciation', label: 'What do you appreciate about your partner lately?' },
  { key: 'difficulties', label: 'What is difficult at the moment?' },
  { key: 'improve', label: 'What would you like to improve?' },
  { key: 'commitments', label: 'How are you both doing on what you agreed before?' },
] as const;

export default function CheckInScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, partnerName, audience } = useCouple();
  const all = useLive(['check-ins'], checkIns);
  const responses = useLive(['check-in', id], () => checkInResponses(id), 15_000);
  const submitted = useLive(['submissions'], submissions, 15_000);
  const { act } = useAction();
  const checkIn = all.data?.find((c) => c.id === id);
  const stage = stageOf(id, submitted.data ?? [], me.id);
  useEffect(() => { if (stage === 'together') nudgeSeen(`${id}:read`); }, [stage, id]);
  const partnerDone = submitted.data?.some((s) => s.activity_id === id && s.user_id !== me.id);

  return (
    <Screen title={checkIn ? `Check-in: ${stampLabel(checkIn.created_at).toLowerCase()}` : 'Check-in'} loads={[all, responses, submitted]} locked={stage !== 'together'}
      audience={stage === 'together' ? audience : `Hidden from ${partnerName} until you have both shared`}>
      {!checkIn ? <Empty text="This check-in no longer exists." />
        : stage === 'answer' ? <Form id={id} saved={responses.data?.find((r) => r.user_id === me.id)} />
        : (
          <>
            {stage === 'waiting' ? (
              <Card tint><T kind="heading">Your answers are in</T><T>You’ll both see everything once {partnerName} has answered too. Until then a note on {partnerName}’s Home says that yours are waiting, and you’ll hear when it’s open.</T></Card>
            ) : null}
            <Review responses={responses.data ?? []} />
          </>
        )}
      {checkIn?.created_by === me.id && !partnerDone ? (
        <Button label="Delete check-in" kind="danger" onPress={() => confirm('Delete this check-in?', 'It will disappear for both of you.', 'Delete',
          async () => { if (await act(() => deleteCheckIn(id))) router.back(); })} />
      ) : null}
    </Screen>
  );
}

function Form({ id, saved }: { id: string; saved?: CheckInResponse }) {
  const { me, partnerName, relationshipId } = useCouple();
  const active = useLive(['goals'], goals);
  const [draft, setDraft] = useState<CheckInDraft>({
    feeling: saved?.feeling ?? null, heard: saved?.heard ?? null, supported: saved?.supported ?? null,
    difficulties: saved?.difficulties ?? '', appreciation: saved?.appreciation ?? '', improve: saved?.improve ?? '', commitments: saved?.commitments ?? '',
  });
  const [dirty, setDirty] = useState(false);
  const { act, busy } = useAction();
  useUnsavedGuard(dirty);
  const set = (change: Partial<CheckInDraft>) => { setDirty(true); setDraft((d) => ({ ...d, ...change })); };
  const save = async (submit: boolean) => { if (await act(() => saveCheckIn(relationshipId, id, me.id, draft, submit))) setDirty(false); };
  const agreed = (active.data ?? []).filter((g) => g.status === 'active').map((g) => g.title);
  return (
    <>
      {scales.map((s) => <Scale key={s.key} label={s.label} low={s.low} high={s.high} value={draft[s.key]} onChange={(v) => set({ [s.key]: v })} />)}
      {questions.map((q) => (
        <View key={q.key} style={{ gap: 8 }}>
          <Field label={q.label} multiline value={draft[q.key]} onChangeText={(v) => set({ [q.key]: v })} maxLength={4000} />
          {q.key === 'commitments' && agreed.length ? <><T kind="small">What you’re working on:</T><Bullets items={agreed} /></> : null}
        </View>
      ))}
      <Button label="Share my answers" busy={busy} disabled={!draft.feeling || !draft.heard || !draft.supported}
        onPress={() => confirm('Share your answers?', `You can’t change them afterwards. ${partnerName === 'your partner' ? 'Your partner' : partnerName} sees them once you have both answered.`, 'Share', () => void save(true))} />
      <Button label="Save for later" kind="soft" disabled={!dirty} onPress={() => save(false)} />
    </>
  );
}

function Review({ responses }: { responses: CheckInResponse[] }) {
  const colors = useColors();
  const { me, nameOf } = useCouple();
  const ordered = [...responses].sort((a) => (a.user_id === me.id ? -1 : 1));
  return (
    <Section title="Answers">
      {scales.map((s) => (
        <Card key={s.key}>
          <T kind="label">{s.label}</T>
          {ordered.map((r) => <T key={r.user_id}>{nameOf(r.user_id)}: {r[s.key]} of 5</T>)}
          <T kind="small">1 is “{s.low.toLowerCase()}”, 5 is “{s.high.toLowerCase()}”.</T>
        </Card>
      ))}
      {questions.map((q) => (
        <Card key={q.key}>
          <T kind="label">{q.label}</T>
          {ordered.map((r) => (
            <View key={r.user_id}><T kind="small">{nameOf(r.user_id)}</T><T color={r[q.key] ? undefined : colors.muted}>{r[q.key] || 'No answer'}</T></View>
          ))}
        </Card>
      ))}
    </Section>
  );
}
