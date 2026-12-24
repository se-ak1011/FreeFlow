import { useState } from 'react';
import { Button, Empty, List, Row, Screen, Section } from '@/components/ui';
import { householdNotes } from '@/features/home/api';
import { NoteSheet, ReminderRow, type NoteDraft } from '@/features/home/parts';
import { useLive } from '@/lib/data';
import type { NoteKind } from '@/lib/types';

export default function Admin() {
  const notes = useLive(['notes'], householdNotes);
  const [editing, setEditing] = useState<NoteDraft | null>(null);
  const of = (kind: NoteKind) => (notes.data ?? []).filter((n) => n.kind === kind);
  const reminders = of('reminder').sort((a, b) => Number(Boolean(a.done_at)) - Number(Boolean(b.done_at)));
  return (
    <>
      <Screen title="Family administration" audience="both" loads={[notes]}>
        <Button label="Add something" icon="plus" onPress={() => setEditing({ kind: 'note', title: '', body: '', remind_on: null, voice_path: null })} />
        <Section title="Reminders">
          {reminders.length ? <List>{reminders.map((n) => <ReminderRow key={n.id} note={n} onEdit={() => setEditing(n)} />)}</List>
            : <Empty text="Bin days, renewals, school forms. Reminders due within a week also show on your dashboard." />}
        </Section>
        <Section title="Important information">
          {of('info').length ? <List>{of('info').map((n) => <Row key={n.id} icon="info" title={n.title} detail={n.body || undefined} onPress={() => setEditing(n)} />)}</List>
            : <Empty text="Doctor, insurance, landlord: the details you both need to find quickly." />}
        </Section>
        <Section title="Notes">
          {of('note').length ? <List>{of('note').map((n) => <Row key={n.id} icon="file-text" title={n.title} detail={n.body || undefined} onPress={() => setEditing(n)} />)}</List>
            : <Empty text="No notes yet." />}
        </Section>
      </Screen>
      {editing ? <NoteSheet initial={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
