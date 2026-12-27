import { View } from 'react-native';
import { UrgencyDot } from '@/components/badge';
import { useColors } from '@/components/look';
import { Lock, usePremium } from '@/components/premium';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { space, type Urgency } from '@/theme';
import { canUndo } from './gather';
import type { Step } from './steps';

const verbs = { add: 'Add', change: 'Change', done: 'Tick off', remove: 'Delete' } as const;
const icons = { add: 'plus', change: 'edit-2', done: 'check', remove: 'trash-2' } as const;
const past = { add: 'Added', change: 'Changed', done: 'Ticked off', remove: 'Deleted' } as const;

/** Something Flow did, with a way back, or something it offers. */
export function StepRow({ step, busy, onDo, onUndo }: { step: Step; busy: boolean; onDo: () => void; onUndo: () => void }) {
  const accent = useAccent();
  const colors = useColors();
  const { does, kind, title, detail, state, values } = step;
  const verb = does === 'add' && kind === 'memory' ? 'Remember' : verbs[does];
  const colour = values.start_urgency as Urgency | undefined;
  const done = state === 'done';
  const { flowPlans, flowTasks } = usePremium();
  const paid = kind === 'meal' ? flowPlans : (kind === 'task' || kind === 'step') && flowTasks;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, padding: space.m, borderRadius: 18, backgroundColor: accent.soft }}>
      <View style={{ flex: 1, gap: 2 }}>
        {done ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="check" size={14} color={accent.strong} /><T kind="small" size={12.5} strong color={accent.strong}>{does === 'add' && kind === 'memory' ? 'Remembered' : past[does]}</T></View> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>{colour ? <UrgencyDot value={colour} /> : null}<T kind="label" style={{ flexShrink: 1 }}>{title}</T>{paid ? <Lock /> : null}</View>
        <T kind="small">{detail}</T>
        {state === 'failed' ? <T kind="small" color={colors.danger}>That didn’t work.</T> : null}
      </View>
      {!done ? <Button small icon={icons[does]} label={state === 'failed' ? 'Try again' : verb} name={`${verb} ${title}`} disabled={busy} onPress={onDo} />
        : canUndo(step) ? <Button small kind="plain" label="Undo" name={`Undo ${title}`} disabled={busy} onPress={onUndo} /> : null}
    </View>
  );
}

export function Bubble({ text }: { text: string }) {
  const accent = useAccent();
  const colors = useColors();
  return <View style={{ paddingHorizontal: space.m, paddingVertical: space.s, borderRadius: 18, backgroundColor: accent.soft }}><T kind="small" color={colors.ink}>{text}</T></View>;
}
