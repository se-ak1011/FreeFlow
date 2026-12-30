import { useEffect, useState } from 'react';
import { Chips, Segments } from '@/components/forms';
import { Button, Empty, List, Screen } from '@/components/ui';
import { onlyMe, useCouple } from '@/features/account/session';
import { openAdd } from '@/features/add/open';
import { useDoneTasks, useOpenTasks } from '@/features/dashboard/data';
import { byUrgency, urgencyNow } from '@/features/home/limits';
import { PastTask, PastTaskSheet, TaskRow, TaskSheet, type TaskDraft } from '@/features/home/parts';
import { useMarkSeen, useNews } from '@/features/news/api';
import type { Task } from '@/lib/types';
import { urgencies, type Urgency } from '@/theme';

type Page = 'open' | 'done';
type Tag = Urgency | 'all' | 'notes';

export default function Tasks() {
  const { me, couple, people, audience, mixed } = useCouple();
  const open = useOpenTasks();
  const completed = useDoneTasks();
  const news = useNews().filter((n) => n.open.kind === 'past');
  const seen = useMarkSeen();
  const [page, setPage] = useState<Page>('open');
  const [who, setWho] = useState<string | null>('all');
  const [tag, setTag] = useState<Tag>('all');
  const [editing, setEditing] = useState<TaskDraft | null>(null);
  const [reading, setReading] = useState<Task | null>(null);
  const openShown = (open.data ?? []).filter((t) => who === 'all' || t.assigned_to === who)
    .map((task) => ({ task, urgency: urgencyNow(task), due: task.due_on })).sort(byUrgency);
  const doneShown = (completed.data ?? []).filter((t) => tag === 'all' || (tag === 'notes' ? t.outcome || t.outcome_voice_path : t.urgency === tag));

  // This list shows notes in full, so looking at it is reading them. Urgent ones stay new until you open them.
  const read = page === 'done' ? news.filter((n) => n.level !== 'red').map((n) => n.id).join() : '';
  useEffect(() => {
    if (!read) return;
    const timer = setTimeout(() => void seen(read.split(',')), 2500);
    return () => clearTimeout(timer);
  }, [read, seen]);

  return (
    <>
      <Screen title="To-do list" audience={mixed ?? audience} loads={[open, completed]}>
        <Button label="Add a to-do" icon="plus" onPress={() => openAdd({ kind: 'todo', who: page === 'done' || who === 'all' ? null : who === me.id && couple ? onlyMe : who })} />
        <Segments name="Which to-dos" options={[{ value: 'open' as Page, label: 'To do' }, { value: 'done' as Page, label: news.length ? `Done (${news.length} new)` : 'Done' }]} value={page} onChange={setPage} />
        {page === 'open' ? (
          <>
            {people.length ? <Chips options={[{ value: 'all' as string | null, label: 'Everything' }, ...people.slice(1), people[0]]} value={who} onChange={setWho} /> : null}
            {openShown.length ? (
              <List>{openShown.map(({ task }) => <TaskRow key={task.id} task={task} onEdit={() => setEditing(task)} />)}</List>
            ) : <Empty text="Nothing open here." />}
          </>
        ) : (
          <>
            <Chips options={[{ value: 'all' as Tag, label: 'Everything' }, { value: 'notes', label: 'With notes' }, ...[...urgencies].reverse().map((u) => ({ value: u.value, label: u.label }))]} value={tag} onChange={setTag} />
            {doneShown.length ? (
              <List>{doneShown.map((t) => <PastTask key={t.id} task={t} isNew={news.some((n) => n.id === t.id)} onOpen={() => { void seen([t.id]); setReading(t); }} />)}</List>
            ) : <Empty text={tag === 'all' ? 'Nothing done yet.' : 'Nothing with this tag.'} />}
          </>
        )}
      </Screen>
      {editing ? <TaskSheet initial={editing} onClose={() => setEditing(null)} /> : null}
      {reading ? <PastTaskSheet task={reading} onClose={() => setReading(null)} /> : null}
    </>
  );
}
