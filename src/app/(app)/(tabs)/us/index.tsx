import { Redirect } from 'expo-router';
import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useBridges, useCheckIns, useGoals, useProfiles, useSubmissions, useSuggestions } from '@/features/dashboard/data';
import { usWidgets } from '@/features/spaces/widgets';
import { JoinLater } from '@/features/us/alone';

export default function UsDashboard() {
  const { audience, couple } = useCouple();
  const loads = [useProfiles(), useCheckIns(), useSubmissions(), useBridges(), useGoals(), useSuggestions()];
  const { arrange, page } = useLayout('us', usWidgets);
  // Reached only by going back from Goals or Get help.
  if (!couple) return <Redirect href="/me" />;
  return (
    <Screen root title="Us" audience={audience} action={<>{arrange}<AccountButton /></>} loads={loads}>
      {page}
      <JoinLater />
    </Screen>
  );
}
