import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { DateField, Field } from '@/components/forms';
import { Button, Empty, Screen } from '@/components/ui';
import { useUnsavedGuard } from '@/components/unsaved';
import { NoteField } from '@/components/voice';
import { deleteJournalEntry, journalEntry, saveJournalEntry } from '@/features/me/api';
import { useAction, useLive } from '@/lib/data';
import { today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import type { JournalEntry } from '@/lib/types';

export default function JournalEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const query = useLive(['journal', id], () => (isNew ? Promise.resolve(null) : journalEntry(id)));
  return (
    <Screen title={isNew ? 'New entry' : 'Journal entry'} audience="me" loads={[query]}>
      {isNew || query.data ? <Editor key={id} saved={query.data ?? null} /> : <Empty text="This entry no longer exists." />}
    </Screen>
  );
}

function Editor({ saved }: { saved: JournalEntry | null }) {
  const [entry, setEntry] = useState({
    entry_date: saved?.entry_date ?? today(), title: saved?.title ?? '', body: saved?.body ?? '', category: saved?.category ?? '', voice_path: saved?.voice_path ?? null,
  });
  const [dirty, setDirty] = useState(false);
  const { act, busy } = useAction();
  const goBack = useUnsavedGuard(dirty);
  const set = (change: Partial<typeof entry>) => { setDirty(true); setEntry((e) => ({ ...e, ...change })); };
  const finish = async (change: () => Promise<unknown>) => {
    if (await act(change)) goBack();
  };
  return (
    <>
      <DateField label="Date" value={entry.entry_date} onChange={(v) => v && set({ entry_date: v })} />
      <Field label="Title (optional)" value={entry.title} onChangeText={(title) => set({ title })} maxLength={200} />
      <NoteField label="Your thoughts" value={entry.body} onChangeText={(body) => set({ body })} maxLength={20000} style={{ minHeight: 260 }} voice={entry.voice_path} onVoice={(voice_path) => set({ voice_path })} />
      <Field label="Category (optional)" placeholder="Work, family, gratitude" value={entry.category} onChangeText={(category) => set({ category })} maxLength={40} />
      <Button label="Save entry" busy={busy} disabled={!(entry.body.trim() || entry.voice_path) || (!dirty && Boolean(saved))}
        onPress={() => finish(() => saveJournalEntry({
          id: saved?.id, entry_date: entry.entry_date, title: entry.title.trim(), body: entry.body.trim() || (entry.voice_path ? 'Voice note' : ''), voice_path: entry.voice_path, category: entry.category.trim() || null,
        }))} />
      {saved ? (
        <Button label="Delete entry" kind="danger" onPress={() => confirm('Delete this entry?', 'This can’t be undone.', 'Delete', () => void finish(() => deleteJournalEntry(saved.id)))} />
      ) : null}
    </>
  );
}
