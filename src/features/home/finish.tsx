import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UrgencyDot, useUrgency } from '@/components/badge';
import { Chips, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, T, useLook } from '@/components/ui';
import { NoteField } from '@/components/voice';
import { useCouple } from '@/features/account/session';
import { useDoneTasks, useOpenTasks } from '@/features/dashboard/data';
import { useMarkSeen } from '@/features/news/api';
import { show, useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import type { Outcome, Reward, Task } from '@/lib/types';
import { radius, space, urgencies, type Urgency } from '@/theme';
import { finishTask, reopenTask, saveOutcome } from './api';
import { earned } from './rewards';
import { Surprise } from './surprise';

type Finish = (task: Pick<Task, 'id' | 'title'>, /** A surprise waits for this: a phone can't open a sheet over another one. */ until?: Promise<unknown>) => Promise<boolean>;
const FinishContext = createContext<Finish>(async () => false);
/** Ticks a to-do off, right away. Who did it and how it went can be said after that, and nobody has to. Resolves to whether it is done. */
export const useFinishTask = () => use(FinishContext);

/** So long there is a way back, and room for a word about it. */
const stays = 7000;

export function FinishTasks({ children }: { children: ReactNode }) {
  const { me } = useCouple();
  const [done, setDone] = useState<Pick<Task, 'id' | 'title'> | null>(null);
  const [saying, setSaying] = useState(false);
  const [prize, setPrize] = useState<Reward | null>(null);
  const { act } = useAction();
  const seen = useMarkSeen();
  useEffect(() => { if (!done || saying) return; const timer = setTimeout(() => setDone(null), stays); return () => clearTimeout(timer); }, [done, saying]);
  const finish: Finish = async (task, until) => {
    if (!await act(async () => { await finishTask(task.id, { ...justDone, completed_by: me.id }); await seen([task.id]); }, () => gone(task.id))) return false;
    success();
    setSaying(false); setDone({ id: task.id, title: task.title });
    const found = await earned(task.id, me.id).catch(() => null);
    if (found) void Promise.resolve(until).then(() => setPrize(found));
    return true;
  };
  const undo = async () => { const last = done; if (last && await act(() => reopenTask(last.id))) { tick(); setDone(null); } };
  return (
    <FinishContext value={finish}>
      {children}
      {done && !saying && !prize ? <Done key={done.id} title={done.title} onUndo={() => void undo()} onSay={() => { tick(); setSaying(true); }} /> : null}
      {prize ? <Sheet title="A surprise for you" onClose={() => setPrize(null)}><Surprise reward={prize} onClose={() => setPrize(null)} /></Sheet>
        : done && saying ? <SaySheet task={done} onClose={() => { setSaying(false); setDone(null); }} /> : null}
    </FinishContext>
  );
}

const justDone = { outcome: '', urgency: null, outcome_voice_path: null };
const gone = (id: string) => show<Task[]>(['tasks', 'open'], (tasks) => tasks.filter((t) => t.id !== id));

/** Says that it is done, at the bottom, without being in the way. */
function Done({ title, onUndo, onSay }: { title: string; onUndo: () => void; onSay: () => void }) {
  const colors = useColors();
  const { accents, mode } = useLook();
  const insets = useSafeAreaInsets();
  const word = (label: string, name: string, onPress: () => void) => (
    <Press accessibilityRole="button" accessibilityLabel={name} hitSlop={6} onPress={onPress} style={styles.word}><T strong size={14} color={accents.home.strong}>{label}</T></Press>
  );
  return (
    <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOut.duration(150)} accessibilityLiveRegion="polite" testID="done" style={[styles.done, { /* Above the two corners. */ bottom: insets.bottom + 146, backgroundColor: colors.surface, borderColor: accents.home.rim }]}>
      <Icon name="check-circle" size={18} color={urgencies[0][mode].strong} />
      <T size={14.5} numberOfLines={1} style={{ flex: 1 }}>{title}</T>
      {word('Undo', `Not done after all: ${title}`, onUndo)}
      {word('Add a word', `Say who did ${title}, or how it went`, onSay)}
    </Animated.View>
  );
}

/** Who did it and how it went, of something that is done already. */
function SaySheet({ task, onClose }: { task: Pick<Task, 'id' | 'title'>; onClose: () => void }) {
  const { me, own } = useCouple();
  const alone = useDoneTasks().data?.find((t) => t.id === task.id)?.relationship_id === own?.id;
  const { act, busy } = useAction();
  const save = async (outcome: Outcome) => { if (await act(() => saveOutcome(task.id, outcome))) { success(); onClose(); } };
  return <Sheet title={task.title} onClose={onClose}><OutcomeFields alone={alone && Boolean(own)} start={{ ...justDone, completed_by: me.id }} button="Save" busy={busy} onSave={save} /></Sheet>;
}

/** Asks, and then finishes the to-do. If the other person hid something in it, that comes out. */
export function FinishSheet({ task, onClose }: { task: Pick<Task, 'id' | 'title'>; onClose: (done: boolean) => void }) {
  const { me, own } = useCouple();
  const alone = useOpenTasks().data?.find((t) => t.id === task.id)?.relationship_id === own?.id;
  const { act, busy } = useAction();
  const seen = useMarkSeen();
  const [prize, setPrize] = useState<Reward | null>(null);
  const save = async (outcome: Outcome) => {
    if (!await act(async () => { await finishTask(task.id, outcome); await seen([task.id]); }, () => gone(task.id))) return;
    success();
    const found = outcome.completed_by === me.id ? await earned(task.id, me.id).catch(() => null) : null;
    if (found) setPrize(found); else onClose(true);
  };
  // One sheet for both: a phone can't open one while it closes another.
  return (
    <Sheet title={prize ? 'A surprise for you' : task.title} onClose={() => onClose(Boolean(prize))}>
      {prize ? <Surprise reward={prize} onClose={() => onClose(true)} />
        : <OutcomeFields alone={alone && Boolean(own)} start={{ ...justDone, completed_by: me.id }} button="Done" busy={busy} onSave={save} />}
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

const styles = StyleSheet.create({
  done: { position: 'absolute', left: space.m, right: space.m, flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 52, paddingLeft: 16, paddingRight: 8, borderRadius: 26, borderWidth: 1 },
  word: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
});
