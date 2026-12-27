import { createContext, use, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { UrgencyDot, useUrgency } from '@/components/badge';
import { Chips, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, T } from '@/components/ui';
import { NoteField } from '@/components/voice';
import { useCouple } from '@/features/account/session';
import { useOpenTasks } from '@/features/dashboard/data';
import { useMarkSeen } from '@/features/news/api';
import { show, useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import type { Outcome, Reward, Task } from '@/lib/types';
import { radius, space, urgencies, type Urgency } from '@/theme';
import { finishTask } from './api';
import { earned } from './rewards';
import { Surprise } from './surprise';

type Finish = (task: Pick<Task, 'id' | 'title'>) => Promise<boolean>;
const FinishContext = createContext<Finish>(async () => false);
/** Asks who did a task and how it went, then ticks it off. Resolves to false when someone changes their mind. */
export const useFinishTask = () => use(FinishContext);

export function FinishTasks({ children }: { children: ReactNode }) {
  const [task, setTask] = useState<Pick<Task, 'id' | 'title'> | null>(null);
  const answer = useRef<(done: boolean) => void>(() => {});
  const finish: Finish = (next) => new Promise((resolve) => { answer.current = resolve; setTask(next); });
  const close = (done: boolean) => { setTask(null); answer.current(done); };
  return (
    <FinishContext value={finish}>
      {children}
      {task ? <FinishSheet key={task.id} task={task} onClose={close} /> : null}
    </FinishContext>
  );
}

/** Asks, and then finishes the to-do. If the other person hid something in it, that comes out. */
export function FinishSheet({ task, onClose }: { task: Pick<Task, 'id' | 'title'>; onClose: (done: boolean) => void }) {
  const { me, own } = useCouple();
  const alone = useOpenTasks().data?.find((t) => t.id === task.id)?.relationship_id === own?.id;
  const { act, busy } = useAction();
  const seen = useMarkSeen();
  const [prize, setPrize] = useState<Reward | null>(null);
  const save = async (outcome: Outcome) => {
    if (!await act(async () => { await finishTask(task.id, outcome); await seen([task.id]); }, () => show<Task[]>(['tasks', 'open'], (tasks) => tasks.filter((t) => t.id !== task.id)))) return;
    success();
    const found = outcome.completed_by === me.id ? await earned(task.id, me.id).catch(() => null) : null;
    if (found) setPrize(found); else onClose(true);
  };
  // One sheet for both: a phone can't open one while it closes another.
  return (
    <Sheet title={prize ? 'A surprise for you' : task.title} onClose={() => onClose(Boolean(prize))}>
      {prize ? <Surprise reward={prize} onClose={() => onClose(true)} />
        : <OutcomeFields alone={alone && Boolean(own)} start={{ completed_by: me.id, outcome: '', urgency: null, outcome_voice_path: null }} button="Done" busy={busy} onSave={save} />}
    </Sheet>
  );
}

/** Who did it, how it went and how much that matters. Everything but the first is up to you. */
export function OutcomeFields({ alone, start, button, busy, onSave }: { /** The other one never saw this to-do. */ alone?: boolean; start: Outcome; button: string; busy: boolean; onSave: (outcome: Outcome) => Promise<void> }) {
  const { me, partner: other } = useCouple();
  const partner = alone ? null : other;
  const [now, setNow] = useState(start);
  const people = [{ value: me.id as string | null, label: 'Me' }, ...(partner ? [{ value: partner.id as string | null, label: partner.display_name }, { value: null, label: 'Both of us' }] : [])];
  return (
    <>
      {partner ? <Chips label="Who did it?" options={people} value={now.completed_by} onChange={(completed_by) => setNow({ ...now, completed_by })} /> : null}
      <NoteField label="How did it go? (optional)" placeholder={partner ? `What ${partner.display_name} should know, or what to remember` : 'What to remember'} value={now.outcome} maxLength={4000} style={{ minHeight: 76 }}
        onChangeText={(outcome) => setNow((n) => ({ ...n, outcome }))} voice={now.outcome_voice_path} onVoice={(outcome_voice_path) => setNow((n) => ({ ...n, outcome_voice_path }))} />
      <UrgencyPicker label={partner ? `Does ${partner.display_name} need to know? (optional)` : 'Tag (optional)'} value={now.urgency} onChange={(urgency) => setNow({ ...now, urgency })} />
      <Button label={button} icon="check" busy={busy} onPress={() => void onSave({ ...now, outcome: now.outcome.trim() })} />
    </>
  );
}

/** `words` replaces what each colour is called. `always`: tapping the chosen one doesn't clear it. */
export function UrgencyPicker({ label, value, onChange, words, always }: {
  label: string; value: Urgency | null; onChange: (value: Urgency | null) => void; words?: Record<Urgency, string>; always?: boolean;
}) {
  const colors = useColors();
  const look = useUrgency();
  return (
    <View style={{ gap: space.s }}>
      <T kind="label">{label}</T>
      <View style={{ flexDirection: 'row', gap: space.s }} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {urgencies.map((u) => {
          const on = u.value === value;
          const { strong, soft } = look(u.value);
          return (
            <Press key={u.value} accessibilityRole="radio" accessibilityLabel={words?.[u.value] ?? u.label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(on && !always ? null : u.value); }}
              style={{ flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 4, borderRadius: radius.s, borderWidth: 2, borderColor: on ? strong : colors.line, backgroundColor: on ? soft : colors.surface }}>
              {words ? <UrgencyDot value={u.value} size={14} /> : <Icon name={u.icon} size={20} color={strong} />}
              <T kind="small" size={12.5} strong={on} color={colors.ink} style={{ textAlign: 'center' }}>{words?.[u.value] ?? u.label}</T>
            </Press>
          );
        })}
      </View>
    </View>
  );
}
