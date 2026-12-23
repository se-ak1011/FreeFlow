import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AccountButton, Avatar } from '@/components/account-button';
import { Board, BoardCard, Few, Hint, Item, QuickAdd } from '@/components/board';
import { Button, Progress, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { addCommitment, checkIns, communicationProfiles, conversations, goals, setCommitmentDone, startCheckIn, submissions } from '@/features/us/api';
import { profileFields } from '@/features/us/content';
import { GoalSheet } from '@/features/us/goal-sheet';
import { InterpreterForm } from '@/features/us/interpreter-form';
import { checkInStatus, stageOf } from '@/features/us/status';
import { useAction, useLive } from '@/lib/data';
import type { Goal } from '@/lib/types';

export default function UsDashboard() {
  const { me, partner, partnerName, relationship, relationshipId } = useCouple();
  const profiles = useLive(['profiles'], communicationProfiles);
  const allCheckIns = useLive(['check-ins'], checkIns);
  const submitted = useLive(['submissions'], submissions);
  const talks = useLive(['conversations'], conversations);
  const allGoals = useLive(['goals'], goals);
  const { act, busy } = useAction();
  const [adding, setAdding] = useState(false);

  const mine = profiles.data?.find((p) => p.user_id === me.id);
  const filled = profileFields.filter((f) => mine?.[f.key]).length;
  const answers = submitted.data ?? [];
  const checkIn = checkInStatus(allCheckIns.data ?? [], answers, me.id, partnerName, relationship!.check_in_every_days);
  const latest = allCheckIns.data?.[0];
  const running = latest && stageOf(latest.id, answers, me.id) !== 'together' ? latest : null;
  const openCheckIn = (id: string) => router.push({ pathname: '/us/check-ins/[id]', params: { id } }, { withAnchor: true });
  const openTalks = (talks.data ?? []).filter((c) => !c.completed_at);
  const stageText = { answer: 'Add your answers', waiting: `Waiting for ${partnerName}`, together: 'Read together' };
  const active = (allGoals.data ?? []).filter((g) => g.status === 'active');

  return (
    <>
      <Screen root title="Us" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'}
        action={<AccountButton />} loads={[profiles, allCheckIns, submitted, talks, allGoals]}>
        <Section title="Hard to put into words?" action={<Button label="Earlier" kind="plain" onPress={() => router.push('/us/interpreter')} />}>
          <InterpreterForm short />
        </Section>

        <Board
          left={<>
            <BoardCard title="Check-in" icon="heart" tone="plum" href="/us/check-ins">
              <T kind="label">{checkIn.title}</T>
              <T kind="small">{checkIn.detail}</T>
              {running || checkIn.due ? (
                <Button small label={running ? 'Open it' : 'Start one'} busy={busy}
                  onPress={() => (running ? openCheckIn(running.id) : act(async () => openCheckIn(await startCheckIn(relationshipId))))} />
              ) : null}
            </BoardCard>
          </>}
          right={<>
            <BoardCard title="Conversations" icon="message-square" tone="periwinkle" href="/us/conversations">
              <Few items={openTalks} max={3}>
                {(c) => <Item key={c.id} title={c.title} detail={stageText[stageOf(c.id, answers, me.id)]}
                  onPress={() => router.push({ pathname: '/us/conversations/[id]', params: { id: c.id } }, { withAnchor: true })} />}
              </Few>
              {openTalks.length ? null : <Hint>Guided questions for the two of you.</Hint>}
              <Button small kind="soft" label="Pick a topic" onPress={() => router.push('/us/conversations')} />
            </BoardCard>
            <BoardCard title="Profiles" icon="users" tone="lilac" href="/us/profiles">
              <T kind="small">{filled < profileFields.length ? `Yours: ${filled} of ${profileFields.length} parts` : 'Yours is complete'}</T>
              <Progress done={filled} total={profileFields.length} tone="lilac" />
            </BoardCard>
          </>}
        />

        <BoardCard title="Goals and agreements" icon="flag" tone="violet" href="/us/goals" addLabel="New goal or agreement" onAdd={() => setAdding(true)}>
          {active.length ? active.map((g) => <GoalSteps key={g.id} goal={g} />) : <Hint>What you are working towards, and what you have agreed.</Hint>}
        </BoardCard>
      </Screen>
      {adding ? <GoalSheet initial={{ kind: 'goal', category: 'communication', title: '', description: '', target_on: null }} onClose={() => setAdding(false)} /> : null}
    </>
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
