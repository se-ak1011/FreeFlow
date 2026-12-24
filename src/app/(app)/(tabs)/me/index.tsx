import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useInsights, useJournal, useReflections } from '@/features/dashboard/data';
import { InsightsCard, JournalCard, MoodCard } from '@/features/dashboard/me-cards';
import { useDays, useTags } from '@/features/energy/api';
import { EnergyCard } from '@/features/energy/cards';

export default function MeDashboard() {
  const { me, settings } = useCouple();
  const days = useDays();
  const tags = useTags();
  const loads = [useJournal(), useReflections(), useInsights(), ...(settings.energy ? [days, tags] : [])];
  const { arrange, page } = useLayout('me', {
    energy: settings.energy && { title: 'My energy', icon: 'battery-charging', node: <EnergyCard />, full: true },
    mood: { title: 'How do you feel', icon: 'smile', node: <MoodCard />, full: true },
    journal: { title: 'Journal', icon: 'book-open', node: <JournalCard />, full: true },
    insights: { title: 'Insights', icon: 'compass', node: <InsightsCard />, full: true },
  });
  return <Screen root title={me.display_name} audience="me" action={<>{arrange}<AccountButton alone /></>} loads={loads}>{page}</Screen>;
}
