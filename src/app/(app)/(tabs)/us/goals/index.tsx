import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Empty, List, Screen, Section } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { goals } from '@/features/us/api';
import { GoalRow } from '@/features/us/goal-row';
import { GoalSheet } from '@/features/us/goal-sheet';
import { useLive } from '@/lib/data';
import type { Goal } from '@/lib/types';

export default function Goals() {
  const { audience, couple } = useMine();
  const all = useLive(['goals'], goals);
  const [adding, setAdding] = useState(false);
  const rows = (items: Goal[]) => (
    <List>{items.map((g) => <GoalRow key={g.id} goal={g} />)}</List>
  );
  const active = (kind: Goal['kind']) => (all.data ?? []).filter((g) => g.status === 'active' && g.kind === kind);
  const completed = (all.data ?? []).filter((g) => g.status === 'completed');
  return (
    <>
      <Screen title={couple ? 'Goals and agreements' : 'Goals'} audience={audience} loads={[all]}>
        <Button label={couple ? 'Add a goal or agreement' : 'Add a goal'} icon="plus" onPress={() => setAdding(true)} />
        <Section title="Goals">{active('goal').length ? rows(active('goal')) : <Empty text={couple ? 'What would you like to be better at, or do more of, together?' : 'What would you like to be better at, or do more of?'} />}</Section>
        {!couple && !active('agreement').length ? null : <Section title="Agreements">{active('agreement').length ? rows(active('agreement')) : <Empty text="Write down what you have agreed, so neither of you has to remember it alone." />}</Section>}
        {completed.length ? <Section title="Completed">{rows(completed)}</Section> : null}
      </Screen>
      {adding ? (
        <GoalSheet initial={{ kind: 'goal', category: 'communication', title: '', description: '', target_on: null }} onClose={() => setAdding(false)}
          onSaved={(id) => router.push({ pathname: '/us/goals/[id]', params: { id } })} />
      ) : null}
    </>
  );
}
