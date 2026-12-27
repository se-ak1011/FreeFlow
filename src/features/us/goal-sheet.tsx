import { useState } from 'react';
import { Chips, DateField, Field, Sheet } from '@/components/forms';
import { Button } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { saveGoal, type GoalDraft } from './api';
import { goalCategories } from './content';

export function GoalSheet({ initial, onClose, onSaved }: { initial: GoalDraft; onClose: () => void; onSaved?: (id: string) => void }) {
  const { relationshipId, couple } = useMine();
  const [goal, setGoal] = useState(!couple && !initial.id ? { ...initial, category: 'other' as const } : initial);
  const { act, busy } = useAction();
  const save = () => act(async () => {
    const { id, kind, category, title, description, target_on } = goal;
    const savedId = await saveGoal(relationshipId, { id, kind, category, title: title.trim(), description: description.trim(), target_on });
    onClose();
    onSaved?.(savedId);
  });
  return (
    <Sheet title={goal.id ? 'Edit' : couple ? 'New goal or agreement' : 'New goal'} onClose={onClose}>
      {couple ? <Chips options={[{ value: 'goal', label: 'A goal we work towards' }, { value: 'agreement', label: 'An agreement we keep' }] as const}
        value={goal.kind} onChange={(kind) => setGoal({ ...goal, kind })} /> : null}
      <Field label="In one sentence" placeholder={!couple ? 'Swim once a week' : goal.kind === 'goal' ? 'One evening a week without phones' : 'We take a 20-minute break when we start shouting'}
        value={goal.title} onChangeText={(title) => setGoal({ ...goal, title })} maxLength={200} />
      {couple ? <Chips label="About" options={goalCategories} value={goal.category} onChange={(category) => setGoal({ ...goal, category })} /> : null}
      <Field label="Details" multiline value={goal.description} onChangeText={(description) => setGoal({ ...goal, description })} maxLength={4000} />
      <DateField label={goal.kind === 'goal' ? 'Target date' : 'Review on'} optional value={goal.target_on} onChange={(target_on) => setGoal({ ...goal, target_on })} />
      <Button label="Save" busy={busy} disabled={!goal.title.trim()} onPress={save} />
    </Sheet>
  );
}
