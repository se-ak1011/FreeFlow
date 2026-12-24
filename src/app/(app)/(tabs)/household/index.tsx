import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useHouseholdNotes, useLists, useOpenTasks } from '@/features/dashboard/data';
import { InfoCard, ShoppingCard, TasksCard } from '@/features/dashboard/household-cards';
import { useChildren } from '@/features/kids/api';
import { KidsCard } from '@/features/kids/start';
import { PartnerTag } from '@/features/energy/cards';

export default function HouseholdDashboard() {
  const { partner } = useCouple();
  const hasKids = Boolean(useChildren().data?.length);
  const loads = [useOpenTasks(), useLists(), useHouseholdNotes()];
  const { arrange, page } = useLayout('household', {
    tasks: { title: 'Tasks', icon: 'check-square', node: <TasksCard /> },
    shopping: { title: 'Shopping', icon: 'shopping-cart', node: <ShoppingCard /> },
    info: { title: 'Good to know', icon: 'info', node: <InfoCard /> },
    // Set up in Settings. It only takes room for people who use it.
    kids: hasKids && { title: 'Kids', icon: 'smile', node: <KidsCard />, full: true },
  });
  return (
    <Screen root title="Household" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} action={<>{arrange}<AccountButton /></>} loads={loads}>
      <PartnerTag />
      {page}
    </Screen>
  );
}
