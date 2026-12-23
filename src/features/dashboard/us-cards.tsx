import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { BoardCard, Few, Hint, Item, QuickAdd } from '@/components/board';
import { Button, Progress, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { addCommitment, setCommitmentDone, startCheckIn } from '@/features/us/api';
import { profileFields } from '@/features/us/content';
import { GoalSheet } from '@/features/us/goal-sheet';
import { InterpreterForm } from '@/features/us/interpreter-form';
import { checkInStatus, stageOf } from '@/features/us/status';
import { useAction } from '@/lib/data';
import type { Goal } from '@/lib/types';
import { useCheckIns, useConversations, useGoals, useProfiles, useSubmissions } from './data';

export const InterpreterCard = () => (
  <Section title="Hard to put into words?" action={<Button label="Earlier" kind="plain" onPress={() => router.push('/us/interpreter', { withAnchor: true })} />}>
    <InterpreterForm short />
  </Section>
);

export function CheckInCard() {
  const { me, partnerName, relationship, relationshipId } = useCouple();
  const checkIns = useCheckIns().data ?? [];
  const answers = useSubmissions().data ?? [];
  const { act, busy } = useAction();
  const status = checkInStatus(checkIns, answers, me.id, partnerName, relationship!.check_in_every_days);
  const running = checkIns[0] && stageOf(checkIns[0].id, answers, me.id) !== 'together' ? checkIns[0] : null;
  const open = (id: string) => router.push({ pathname: '/us/check-ins/[id]', params: { id } }, { withAnchor: true });
  return (
    <BoardCard title="Check-in" icon="heart" tone="plum" href="/us/check-ins">
      <T kind="label">{status.title}</T>
      <T kind="small">{status.detail}</T>
      {running || status.due ? (
        <Button small label={running ? 'Open it' : 'Start one'} busy={busy} onPress={() => (running ? open(running.id) : act(async () => open(await startCheckIn(relationshipId))))} />
      ) : null}
    </BoardCard>
  );
}

export function ConversationsCard() {
  const { me, partnerName } = useCouple();
  const answers = useSubmissions().data ?? [];
  const open = (useConversations().data ?? []).filter((c) => !c.completed_at);
  const stageText = { answer: 'Add your answers', waiting: `Waiting for ${partnerName}`, together: 'Read together' };
  return (
    <BoardCard title="Conversations" icon="message-square" tone="periwinkle" href="/us/conversations">
      <Few items={open} max={3}>
        {(c) => <Item key={c.id} title={c.title} detail={stageText[stageOf(c.id, answers, me.id)]}
          onPress={() => router.push({ pathname: '/us/conversations/[id]', params: { id: c.id } }, { withAnchor: true })} />}
      </Few>
      {open.length ? null : <Hint>Guided questions for the two of you.</Hint>}
      <Button small kind="soft" label="Pick a topic" onPress={() => router.push('/us/conversations', { withAnchor: true })} />
    </BoardCard>
  );
}

export function ProfilesCard() {
  const { me } = useCouple();
  const mine = useProfiles().data?.find((p) => p.user_id === me.id);
  const filled = profileFields.filter((f) => mine?.[f.key]).length;
  return (
    <BoardCard title="Profiles" icon="users" tone="lilac" href="/us/profiles">
      <T kind="small">{filled < profileFields.length ? `Yours: ${filled} of ${profileFields.length} parts` : 'Yours is complete'}</T>
      <Progress done={filled} total={profileFields.length} tone="lilac" />
    </BoardCard>
  );
}

export function GoalsCard() {
  const active = (useGoals().data ?? []).filter((g) => g.status === 'active');
  const [adding, setAdding] = useState(false);
  return (
    <BoardCard title="Goals" icon="flag" tone="violet" href="/us/goals" addLabel="New goal or agreement" onAdd={() => setAdding(true)}>
      {active.length ? active.map((g) => <GoalSteps key={g.id} goal={g} />) : <Hint>What you are working towards, and what you have agreed.</Hint>}
      {adding ? <GoalSheet initial={{ kind: 'goal', category: 'communication', title: '', description: '', target_on: null }} onClose={() => setAdding(false)} /> : null}
    </BoardCard>
  );
}

/** A goal with its steps, to tick and add right here. */
function GoalSteps({ goal }: { goal: Goal }) {
  const { relationshipId } = useCouple();
  const { act } = useAction();
  const steps = goal.goal_commitments;
  const left = steps.filter((s) => !s.done_at);
  return (
    <View style={{ gap: 4 }}>
      <Item title={goal.title} detail={steps.length ? `${steps.length - left.length} of ${steps.length} steps done` : undefined}
        onPress={() => router.push({ pathname: '/us/goals/[id]', params: { id: goal.id } }, { withAnchor: true })} />
      {steps.length ? <Progress done={steps.length - left.length} total={steps.length} tone="violet" /> : null}
      <Few items={left} max={3}>
        {(s) => <Item key={s.id} title={s.body} check={`Complete ${s.body}`} onCheck={() => act(() => setCommitmentDone(s.id, true))}
          end={s.assigned_to ? <Avatar id={s.assigned_to} size={22} /> : null} />}
      </Few>
      <QuickAdd label="Add a step" onAdd={(body) => act(() => addCommitment(relationshipId, goal.id, body, null))} />
    </View>
  );
}
