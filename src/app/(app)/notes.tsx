import { useState } from 'react';
import { View } from 'react-native';
import { Chips } from '@/components/forms';
import { Moving } from '@/components/motion';
import { Empty, List, Row, Screen } from '@/components/ui';
import { VoicePlayer } from '@/components/voice';
import { useCouple } from '@/features/account/session';
import { quickNotes, type NoteValues } from '@/features/notes/api';
import { QuickNoteSheet } from '@/features/notes/quick-note';
import { useLive } from '@/lib/data';
import { stampLabel } from '@/lib/dates';

const filters = [{ value: 'all', label: 'All' }, { value: 'mine', label: 'Only me' }, { value: 'shared', label: 'Shared' }] as const;

export default function QuickNotes() {
  const { me, nameOf } = useCouple();
  const notes = useLive(['quick-notes'], quickNotes);
  const [filter, setFilter] = useState<(typeof filters)[number]['value']>('all');
  const [editing, setEditing] = useState<(NoteValues & { mine: boolean }) | null>(null);
  const shown = (notes.data ?? []).filter((n) => filter === 'all' || (filter === 'mine') === Boolean(n.owner_id));
  return (
    <>
      <Screen title="Quick notes" audience="A lock means only you can see it" locked loads={[notes]}>
        <List><Row icon="key" tone="plum" title="Locked notes" detail="Passwords and codes, behind your PIN" href="/locked" /></List>
        <Chips options={filters} value={filter} onChange={setFilter} />
        {shown.length ? (
          <List>
            {shown.map((n) => (
              <Moving key={n.id}>
                <Row icon={n.owner_id ? 'lock' : 'users'} tone={n.owner_id ? 'indigo' : 'violet'} title={n.body} lines={4}
                  detail={`${n.owner_id ? 'Only you' : `Shared by ${n.created_by === me.id ? 'you' : nameOf(n.created_by)}`}, ${stampLabel(n.created_at)}`}
                  below={n.voice_path ? <View style={{ marginTop: 6 }}><VoicePlayer path={n.voice_path} /></View> : null}
                  onPress={() => setEditing({ id: n.id, body: n.body, voice: n.voice_path, shared: !n.owner_id, mine: n.created_by === me.id })} />
              </Moving>
            ))}
          </List>
        ) : <Empty text={filter === 'shared' ? 'Nothing shared yet.' : 'Thought of something? Tap + on any page to note it down.'} />}
      </Screen>
      {editing ? (
        <QuickNoteSheet note={editing} canHide={editing.mine} onChange={(n) => setEditing({ ...editing, ...n })} onClose={() => setEditing(null)} onSaved={() => setEditing(null)} />
      ) : null}
    </>
  );
}
