import { useState } from 'react';
import { BoardCard, Few, Hint, Item } from '@/components/board';
import { Icon } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useQuickNotes } from '@/features/dashboard/data';
import { colors } from '@/theme';
import type { NoteValues } from './api';
import { QuickNoteSheet } from './quick-note';

/** The latest quick notes on a dashboard. `own` leaves out the shared ones. */
export function NotesCard({ own }: { own?: boolean }) {
  const notes = (useQuickNotes().data ?? []).filter((n) => !own || n.owner_id);
  const { me } = useCouple();
  const [editing, setEditing] = useState<(NoteValues & { mine: boolean }) | null>(null);
  return (
    <BoardCard title="Quick notes" icon="edit-3" tone="plum" href="/notes">
      <Few items={notes} max={3}>
        {(n) => (
          <Item key={n.id} title={n.body} onPress={() => setEditing({ id: n.id, body: n.body, shared: !n.owner_id, mine: n.created_by === me.id })}
            end={n.owner_id ? <Icon name="lock" size={13} color={colors.muted} /> : null} />
        )}
      </Few>
      {notes.length ? null : <Hint>Tap the + at the bottom whenever you think of something.</Hint>}
      {editing ? (
        <QuickNoteSheet note={editing} canHide={editing.mine} onChange={(n) => setEditing({ ...editing, ...n })} onClose={() => setEditing(null)} onSaved={() => setEditing(null)} />
      ) : null}
    </BoardCard>
  );
}
