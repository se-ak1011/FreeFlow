import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Field, TimeField } from '@/components/forms';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { saveBusinessTask } from '@/features/business/api';
import { newTodo } from '@/features/business/todos';
import { saveMark } from '@/features/day/api';
import { toTime } from '@/features/day/plan';
import { saveTask } from '@/features/home/api';
import { onDayOnly } from '@/features/home/limits';
import { newTask } from '@/features/home/parts';
import { useAction } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { success } from '@/lib/haptics';
import { run, supabase } from '@/lib/supabase';
import type { Activity, Task } from '@/lib/types';
import { space } from '@/theme';
import { timeFor, usualAfter, type When } from './after';
import { startActivity } from './api';

const minuteNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/** Whose the next one is: the same as what it comes from. */
async function sameAs({ kind, item_id }: Activity, shared: string) {
  if (kind === 'todo') return { business: (await run(supabase.from('business_tasks').select('business_id').eq('id', item_id!).single<{ business_id: string }>())).business_id };
  if (kind === 'task') { const { relationship_id: space_, ...who } = await run(supabase.from('tasks').select('relationship_id, assigned_to, private_to').eq('id', item_id!).single<Pick<Task, 'assigned_to' | 'private_to'> & { relationship_id: string }>()); return { space_, who }; }
  if (kind === 'routine') { const { private_to } = await run(supabase.from('routine_items').select('private_to').eq('id', item_id!).single<{ private_to: string | null }>()); return { space_: shared, who: { private_to, assigned_to: private_to } }; }
  return { space_: shared, who: {} };
}

/** The washing is done, now it has to be hung up: what comes after something, one by one, each when it suits. */
export function NextSteps({ after, onClose }: { after: Activity; onClose: () => void }) {
  const { relationshipId, me } = useMine();
  const { act, busy } = useAction();
  const accent = useAccent();
  const [title, setTitle] = useState('');
  /** What they chose. Until then it goes by what it is. */
  const [chosen, setChosen] = useState<When | null>(null);
  const [at, setAt] = useState<string | null>(null);
  const [added, setAdded] = useState<{ title: string; says: string; when: When }[]>([]);
  const name = title.trim();
  const late = minuteNow() + 60 >= 24 * 60;
  const fits = name ? timeFor(name) : undefined;
  // Only one thing can be done now.
  const busyNow = added.some((a) => a.when === 'now');
  const best = (w: When): When => ((w === 'now' && busyNow) || (w === 'hour' && late) ? 'today' : w);
  const when = chosen ?? best(fits?.when ?? 'now');
  const ideas = usualAfter(after.title).filter((i) => i.title !== name && !added.some((a) => a.title === i.title));
  const options: { value: When; label: string }[] = [
    { value: 'now', label: 'Now' }, ...(late ? [] : [{ value: 'hour' as const, label: 'In an hour' }]), { value: 'time', label: 'At a time' }, { value: 'today', label: 'Any time today' }, { value: 'tomorrow', label: 'Tomorrow' }, { value: 'whenever', label: 'Whenever' },
  ];
  const add = async () => {
    const minute = when === 'now' ? minuteNow() : when === 'hour' ? minuteNow() + 60 : null;
    const time = when === 'time' ? at : minute === null ? null : toTime(minute);
    const day = when === 'whenever' ? {} : onDayOnly(when === 'tomorrow' ? addDays(today(), 1) : today());
    const ok = await act(async () => {
      const { business, space_, who } = await sameAs(after, relationshipId);
      const id = business ? await saveBusinessTask({ ...newTodo(business, name), ...day }) : await saveTask(space_!, { ...newTask(), title: name, ...who, ...day });
      if (time) await saveMark(relationshipId, { day: today(), item_id: id, at: time, state: null });
      if (when === 'now') await startActivity(relationshipId, me.id, { kind: business ? 'todo' : 'task', item_id: id, title: name });
    });
    if (!ok) return;
    success();
    setAdded([...added, { title: name, when, says: when === 'now' ? 'the timer is on' : time ? `at ${time}` : when === 'tomorrow' ? 'tomorrow' : when === 'today' ? 'today' : 'whenever' }]);
    setTitle('');
    setChosen(null);
  };
  return (
    <>
      <T kind="small">{`${after.title} is ticked off.`}</T>
      {added.map((a, i) => (
        <View key={i} accessible style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <Icon name="check" size={16} color={accent.strong} /><T style={{ flex: 1 }}>{`${a.title}, ${a.says}`}</T>
        </View>
      ))}
      <Field label={added.length ? 'Anything else?' : 'What comes next?'} placeholder="Hang up the clothes" value={title} onChangeText={setTitle} maxLength={200} autoFocus={!added.length && !ideas.length} />
      {ideas.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {ideas.map((i) => <Button key={i.title} small kind="soft" icon="plus" label={i.title} onPress={() => { setTitle(i.title); setChosen(null); }} />)}
        </View>
      ) : null}
      <Chips label="When?" options={options} value={when} onChange={setChosen} />
      {fits && when === fits.when ? <T kind="small">{fits.why}</T> : null}
      {when === 'time' ? <TimeField label="What time today?" value={at} onChange={setAt} /> : null}
      <Button icon="plus" kind={added.length && !name ? 'soft' : 'solid'} label={when === 'now' ? 'Add it and start the timer' : 'Add it'} busy={busy} disabled={!name || (when === 'time' && !at)} onPress={() => void add()} />
      {added.length ? <Button kind={name ? 'plain' : 'solid'} label="That’s all" onPress={onClose} /> : null}
    </>
  );
}
