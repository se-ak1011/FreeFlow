import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useInsights, useJournal, useQuickNotes, useReflections } from '@/features/dashboard/data';
import { InsightsCard, JournalCard, MoodCard, ReflectionsCard, WriteCard } from '@/features/dashboard/me-cards';
import { NotesCard } from '@/features/notes/notes-card';

export default function MeDashboard() {
  const { me } = useCouple();
  const loads = [useJournal(), useReflections(), useInsights(), useQuickNotes()];
  const { arrange, page } = useLayout('me', {
    mood: { title: 'How do you feel', icon: 'smile', node: <MoodCard />, full: true },
    write: { title: 'Write in your journal', icon: 'edit-2', node: <WriteCard />, full: true },
    journal: { title: 'Journal', icon: 'book-open', node: <JournalCard /> },
    reflections: { title: 'Reflections', icon: 'sun', node: <ReflectionsCard /> },
    insights: { title: 'Insights', icon: 'compass', node: <InsightsCard /> },
    notes: { title: 'Private notes', icon: 'edit-3', node: <NotesCard own /> },
  }, ['mood', 'write', 'journal', 'reflections', 'insights', 'notes'].map((id) => ({ id })));
  return <Screen root title={me.display_name} audience="me" action={<>{arrange}<AccountButton alone /></>} loads={loads}>{page}</Screen>;
}
