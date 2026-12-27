import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useHouseholdNotes, useLists, useOpenTasks } from '@/features/dashboard/data';
import { useHouseholdWidgets } from '@/features/spaces/widgets';
import { PartnerTag } from '@/features/energy/cards';

export default function HouseholdDashboard() {
  const { audience } = useCouple();
  const loads = [useOpenTasks(), useLists(), useHouseholdNotes()];
  const { arrange, page } = useLayout('household', useHouseholdWidgets());
  return (
    <Screen root title="Household" audience={audience} action={<>{arrange}<AccountButton /></>} loads={loads}>
      <PartnerTag />
      {page}
    </Screen>
  );
}
