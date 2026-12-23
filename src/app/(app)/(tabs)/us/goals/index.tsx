import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Empty, List, Row, Screen, Section } from '@/components/ui';
import { goals } from '@/features/us/api';
import { goalCategories, ratings } from '@/features/us/content';
import { GoalSheet } from '@/features/us/goal-sheet';
import { useLive } from '@/lib/data';
import type { Goal } from '@/lib/types';

function goalDetail(goal: Goal) {
  const done = goal.goal_commitments.filter((c) => c.done_at).length;
  return [
    goalCategories.find((c) => c.value === goal.category)?.label,
    goal.goal_commitments.length ? `${done} of ${goal.goal_commitments.length} commitments done` : null,
    goal.goal_reviews[0] ? ratings.find((r) => r.value === goal.goal_reviews[0].rating)?.label.toLowerCase() : null,
  ].filter(Boolean).join(', ');
}

export default function Goals() {
  const all = useLive(['goals'], goals);
  const [adding, setAdding] = useState(false);
  const rows = (items: Goal[]) => (
    <List>{items.map((g) => <Row key={g.id} icon={g.kind === 'goal' ? 'flag' : 'check-circle'} title={g.title} detail={goalDetail(g)} href={{ pathname: '/us/goals/[id]', params: { id: g.id } }} />)}</List>
  );
  const active = (kind: Goal['kind']) => (all.data ?? []).filter((g) => g.status === 'active' && g.kind === kind);
  const completed = (all.data ?? []).filter((g) => g.status === 'completed');
  return (
    <>
      <Screen title="Goals and agreements" audience="both" loads={[all]}>
        <Button label="Add a goal or agreement" icon="plus" onPress={() => setAdding(true)} />
        <Section title="Goals">{active('goal').length ? rows(active('goal')) : <Empty text="What would you like to be better at, or do more of, together?" />}</Section>
        <Section title="Agreements">{active('agreement').length ? rows(active('agreement')) : <Empty text="Write down what you have agreed, so neither of you has to remember it alone." />}</Section>
        {completed.length ? <Section title="Completed">{rows(completed)}</Section> : null}
      </Screen>
      {adding ? (
        <GoalSheet initial={{ kind: 'goal', category: 'communication', title: '', description: '', target_on: null }} onClose={() => setAdding(false)}
          onSaved={(id) => router.push({ pathname: '/us/goals/[id]', params: { id } })} />
      ) : null}
    </>
  );
}
