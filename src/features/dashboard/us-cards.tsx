import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { BoardCard, Few, Hint, Item, QuickAdd } from '@/components/board';
import { Button, Progress, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { addCommitment, setCommitmentDone, startCheckIn } from '@/features/us/api';
import { bridgeStage } from '@/features/us/bridge';
import { profileFields } from '@/features/us/content';
import { GoalSheet } from '@/features/us/goal-sheet';
import { openBridge, StartBridge } from '@/features/us/start-bridge';
import { checkInStatus, stageOf } from '@/features/us/status';
import { useAction } from '@/lib/data';
import { addDays, toDay, today } from '@/lib/dates';
import type { Goal } from '@/lib/types';
import { filledIn } from '@/features/profile/about';
import { useAbout } from '@/features/profile/api';
import { useBridges, useCheckIns, useGoals, useProfiles, useSubmissions } from './data';

export function BridgeCard() {
  const { me, partner, partnerName } = useCouple();
  const [starting, setStarting] = useState(false);
  const bridges = useBridges().data ?? [];
  const words = { write: 'Write your side', waiting: 'Not ready yet', stuck: 'Not finished', done: 'Read it together' };
  // Finished ones stay for a few days. The rest is on the page of their own.
  const shown = bridges.filter((b) => (b.finished_at ? toDay(new Date(b.finished_at)) >= addDays(today(), -3) : true));
  return (
    <BoardCard title="Bridge" icon="git-merge" tone="periwinkle" href="/us/bridges">
      <Few items={shown} max={3}>
        {(b) => <Item key={b.id} title={b.topic} detail={b.created_by !== me.id && bridgeStage(b, me.id) === 'write' ? `${partnerName} would like to talk this through` : words[bridgeStage(b, me.id)]} onPress={() => openBridge(b.id)} />}
      </Few>
      {shown.length ? null : <Hint>Something between you? Each write your side, and Flow helps you meet. A bridge, not a judge.</Hint>}
      {partner ? <Button small premium kind="soft" label="Start a bridge" onPress={() => setStarting(true)} /> : <Hint>This works once your partner has joined.</Hint>}
      {starting ? <StartBridge onClose={() => setStarting(false)} /> : null}
    </BoardCard>
  );
}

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

export function ProfilesCard() {
  const { me } = useCouple();
  const mine = useProfiles().data?.find((p) => p.user_id === me.id);
  const about = filledIn(useAbout(me.id));
  const filled = about.done + profileFields.filter((f) => mine?.[f.key]).length;
  const total = about.total + profileFields.length;
  return (
    <BoardCard title="Profiles" icon="users" tone="lilac" href="/us/profiles">
      <T kind="small">{filled < total ? `Yours: ${filled} of ${total} parts` : 'Yours is complete'}</T>
      <Progress done={filled} total={total} tone="lilac" />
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
