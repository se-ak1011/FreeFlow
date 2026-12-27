import { TextInput, View } from 'react-native';
import { QuickAdd } from '@/components/board';
import { themed, useColors } from '@/components/look';
import { Checkbox, Icon, IconButton, T, useLook } from '@/components/ui';
import { useAction } from '@/lib/data';
import type { Task, TaskStep } from '@/lib/types';
import { radius, space } from '@/theme';
import { setStepDone, showStep } from './api';
import { useFinishTask } from './finish';
import { inOrder, type StepDraft } from './inside';

/** The tasks inside a to-do, to tick right where they are. After the last one the to-do itself can go too. */
export function Steps({ task }: { task: Task }) {
  const finish = useFinishTask();
  const steps = inOrder(task.steps);
  return (
    <View style={{ gap: 2, paddingLeft: space.s, paddingBottom: space.m }}>
      {steps.map((s) => <Step key={s.id} step={s} onDone={() => { if (steps.every((o) => o.id === s.id || o.done_at)) void finish(task); }} />)}
    </View>
  );
}

function Step({ step, onDone }: { step: TaskStep; onDone: () => void }) {
  const colors = useColors();
  const { act } = useAction();
  const done = Boolean(step.done_at);
  const change = async () => { if (await act(() => setStepDone(step.id, !done), () => showStep(step.id, !done)) && !done) onDone(); };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 36 }}>
      <Checkbox small checked={done} label={`${done ? 'Not done yet' : 'Done'}: ${step.title}`} onPress={change} />
      <T kind="small" size={14.5} color={done ? colors.muted : colors.ink} style={[{ flex: 1 }, done && { textDecorationLine: 'line-through' }]}>{step.title}</T>
    </View>
  );
}

/** How the tasks of a finished to-do ended. */
export const StepsRead = ({ steps }: { steps: TaskStep[] }) => {
  const colors = useColors();
  return (
    <View style={{ gap: 6 }}>
      <T kind="label">Tasks</T>
      {inOrder(steps).map((s) => (
        <View key={s.id} style={{ flexDirection: 'row', gap: space.s }}>
          <Icon name={s.done_at ? 'check' : 'minus'} size={17} color={colors.muted} />
          <T kind="small" color={colors.ink} style={{ flex: 1 }}>{s.title}</T>
        </View>
      ))}
    </View>
  );
};

/** To write them. What is ticked here is ticked at once; the rest goes along when the to-do is saved. */
export function StepFields({ steps, onChange, onType }: { steps: StepDraft[]; onChange: (change: (steps: StepDraft[]) => StepDraft[]) => void; onType: (text: string) => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { lettering } = useLook();
  const { act } = useAction();
  const set = (at: number, values: Partial<StepDraft>) => onChange((all) => all.map((s, i) => (i === at ? { ...s, ...values } : s)));
  const tickOne = async (at: number, { id, done_at }: StepDraft) => {
    if (await act(() => setStepDone(id!, !done_at), () => showStep(id!, !done_at))) set(at, { done_at: done_at ? null : new Date().toISOString() });
  };
  return (
    <View style={{ gap: space.s }}>
      <T kind="label">Tasks inside it</T>
      {steps.map((s, i) => (
        <View key={s.id ?? `new${i}`} style={styles.line}>
          {s.id ? <Checkbox small checked={Boolean(s.done_at)} label={`${s.done_at ? 'Not done yet' : 'Done'}: ${s.title}`} onPress={() => tickOne(i, s)} /> : <View style={styles.dot} />}
          <TextInput accessibilityLabel={`Task ${i + 1}`} value={s.title} onChangeText={(title) => set(i, { title })} maxLength={200}
            style={[styles.input, { fontFamily: lettering.body, fontSize: 15 * lettering.bodyScale }, s.done_at && { color: colors.muted, textDecorationLine: 'line-through' }]} />
          <IconButton name="x" label={`Take off ${s.title}`} color={colors.muted} onPress={() => onChange((all) => all.filter((_, j) => j !== i))} />
        </View>
      ))}
      <QuickAdd label={steps.length ? 'Another task' : 'Such as: message the buyer'} name="Add a task" onType={onType} onAdd={async (title) => { onChange((all) => [...all, { title, done_at: null }]); return true; }} />
    </View>
  );
}

const useStyles = themed((colors) => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  dot: { width: 8, height: 8, borderRadius: 4, marginHorizontal: 8, backgroundColor: colors.muted },
  input: { flex: 1, minWidth: 0, minHeight: 42, paddingHorizontal: space.s, paddingVertical: 0, borderRadius: radius.s, outlineWidth: 0, color: colors.ink, backgroundColor: colors.well },
}));
