import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useBusinesses, useOpenTasks } from '@/features/dashboard/data';
import { useDays, usePlan, useTags } from '@/features/energy/api';
import { DaysCard, SymptomsCard, TagCard, TodayCard } from '@/features/energy/cards';

export default function EnergySpace() {
  const { settings } = useCouple();
  const businesses = useBusinesses();
  const loads = [useDays(), usePlan(), useTags(), useOpenTasks(), ...(settings.business ? [businesses] : [])];
  const { arrange, page } = useLayout('energy', {
    energy: { title: 'My energy today', icon: 'battery-charging', node: <TodayCard />, full: true },
    tag: { title: 'Tag for your partner', icon: 'tag', node: <TagCard />, full: true },
    symptoms: { title: 'What’s going on', icon: 'activity', node: <SymptomsCard />, full: true },
    days: { title: 'Last two weeks', icon: 'bar-chart-2', node: <DaysCard />, full: true },
  }, ['energy', 'tag', 'symptoms', 'days'].map((id) => ({ id })));
  return <Screen root title="Energy" audience="me" action={<>{arrange}<AccountButton alone /></>} loads={loads}>{page}</Screen>;
}
