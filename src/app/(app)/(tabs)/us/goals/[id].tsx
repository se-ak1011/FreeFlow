import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Card, Checkbox, Empty, IconButton, List, Row, Screen, Section, T } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { addCommitment, deleteCommitment, deleteGoal, goals, reviewGoal, setCommitmentDone, setGoalStatus } from '@/features/us/api';
import { goalCategories, ratings } from '@/features/us/content';
import { GoalSheet } from '@/features/us/goal-sheet';
import { useAction, useLive } from '@/lib/data';
import { dayLabel, stampLabel } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import type { Rating } from '@/lib/types';

export default function GoalScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, people, nameOf, relationshipId, audience, couple, forGood } = useMine();
  const all = useLive(['goals'], goals);
  const goal = all.data?.find((g) => g.id === id);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState('');
  const [who, setWho] = useState<string | null>(people.length ? me.id : null);
  const [rating, setRating] = useState<Rating>('mixed');
  const [note, setNote] = useState('');
  const { act, busy } = useAction();
  if (!goal) return <Screen title="Goal" loads={[all]}><Empty text="This goal no longer exists." /></Screen>;

  const done = goal.status === 'completed';
  return (
    <>
      <Screen title={goal.title} audience={audience} loads={[all]}
        action={<IconButton name="edit-2" label="Edit" onPress={() => setEditing(true)} />}>
        <T kind="small">
          {[goal.kind === 'goal' ? 'Goal' : 'Agreement', couple && goalCategories.find((c) => c.value === goal.category)?.label,
            goal.target_on ? `${goal.kind === 'goal' ? 'target' : 'review'} ${dayLabel(goal.target_on)}` : null].filter(Boolean).join(', ')}
        </T>
        {goal.description ? <T>{goal.description}</T> : null}

        <Section title={couple ? 'Commitments' : 'Steps'}>
          {goal.goal_commitments.length ? (
            <List>
              {goal.goal_commitments.map((c) => (
                <Row key={c.id} title={c.body} detail={c.assigned_to ? nameOf(c.assigned_to) : people.length ? 'Both of you' : undefined} done={Boolean(c.done_at)}
                  right={<>
                    <IconButton name="x" label={`Remove ${c.body}`} color={colors.muted} onPress={() => act(() => deleteCommitment(c.id))} />
                    <Checkbox checked={Boolean(c.done_at)} label={`${c.done_at ? 'Reopen' : 'Complete'} ${c.body}`} onPress={() => act(() => setCommitmentDone(c.id, !c.done_at))} />
                  </>} />
              ))}
            </List>
          ) : <Empty text={couple ? 'Who does what to make this happen?' : 'What is the first small step?'} />}
          <Card>
            <Field label={couple ? 'Add a commitment' : 'Add a step'} value={body} onChangeText={setBody} maxLength={500} />
            {people.length ? <Chips label="Who commits to this?" options={[...people.slice(1), { value: null, label: 'Both of us' }]} value={who} onChange={setWho} /> : null}
            <Button label={couple ? 'Add commitment' : 'Add step'} kind="soft" busy={busy} disabled={!body.trim()}
              onPress={async () => { if (await act(() => addCommitment(relationshipId, id, body.trim(), who))) setBody(''); }} />
          </Card>
        </Section>

        <Section title="Progress">
          <Card>
            <Chips label="How is it going?" options={ratings} value={rating} onChange={setRating} />
            <Field label="What do you notice?" multiline value={note} onChangeText={setNote} maxLength={2000} style={{ minHeight: 80 }} />
            <Button label="Add review" kind="soft" busy={busy}
              onPress={async () => { if (await act(() => reviewGoal(relationshipId, id, rating, note.trim()))) setNote(''); }} />
          </Card>
          {goal.goal_reviews.length ? (
            <Card>
              {goal.goal_reviews.map((r) => (
                <View key={r.id}>
                  <T kind="label">{ratings.find((x) => x.value === r.rating)?.label}</T>
                  <T kind="small">{nameOf(r.author_id)}, {stampLabel(r.created_at)}</T>
                  {r.note ? <T>{r.note}</T> : null}
                </View>
              ))}
            </Card>
          ) : null}
        </Section>

        <Button label={done ? 'Make active again' : 'Mark as completed'} icon={done ? 'rotate-ccw' : 'check'} busy={busy}
          onPress={() => act(() => setGoalStatus(id, done ? 'active' : 'completed'))} />
        <Button label="Delete" kind="danger" onPress={() => confirm('Delete this?', `Its steps and reviews go too. ${forGood}`, 'Delete',
          async () => { if (await act(() => deleteGoal(id))) router.back(); })} />
      </Screen>
      {editing ? <GoalSheet initial={goal} onClose={() => setEditing(false)} /> : null}
    </>
  );
}
