import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useCheckIns, useConversations, useGoals, useProfiles, useSubmissions } from '@/features/dashboard/data';
import { usWidgets } from '@/features/spaces/widgets';

export default function UsDashboard() {
  const { partner } = useCouple();
  const loads = [useProfiles(), useCheckIns(), useSubmissions(), useConversations(), useGoals()];
  const { arrange, page } = useLayout('us', usWidgets);
  return (
    <Screen root title="Us" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} action={<>{arrange}<AccountButton /></>} loads={loads}>
      {page}
    </Screen>
  );
}
