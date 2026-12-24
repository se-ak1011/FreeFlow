import { useState } from 'react';
import { BoardCard, Few, Hint, Item } from '@/components/board';
import { useColors } from '@/components/look';
import { Icon } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useQuickNotes } from '@/features/dashboard/data';
import type { NoteValues } from './api';
import { QuickNoteSheet } from './quick-note';

/** The latest quick notes on a dashboard. */
export function NotesCard() {
  const colors = useColors();
  const notes = useQuickNotes().data ?? [];
  const { me } = useCouple();
  const [editing, setEditing] = useState<(NoteValues & { mine: boolean }) | null>(null);
  return (
    <BoardCard title="Quick notes" icon="edit-3" tone="plum" href="/notes">
      <Few items={notes} max={3}>
        {(n) => (
          <Item key={n.id} title={n.body} onPress={() => setEditing({ id: n.id, body: n.body, voice: n.voice_path, shared: !n.owner_id, mine: n.created_by === me.id })}
            end={<>{n.voice_path ? <Icon name="mic" size={13} color={colors.muted} /> : null}{n.owner_id ? <Icon name="lock" size={13} color={colors.muted} /> : null}</>} />
        )}
      </Few>
      {notes.length ? null : <Hint>Tap the + at the bottom whenever you think of something.</Hint>}
      {editing ? (
        <QuickNoteSheet note={editing} canHide={editing.mine} onChange={(n) => setEditing({ ...editing, ...n })} onClose={() => setEditing(null)} onSaved={() => setEditing(null)} />
      ) : null}
    </BoardCard>
  );
}
