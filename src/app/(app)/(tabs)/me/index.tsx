import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useGoals, useInsights, useJournal, useReflections } from '@/features/dashboard/data';
import { useDays, useTags } from '@/features/energy/api';
import { useMeWidgets } from '@/features/spaces/widgets';

export default function MeDashboard() {
  const { me, settings, couple } = useCouple();
  const days = useDays();
  const tags = useTags();
  const goals = useGoals();
  const loads = [useJournal(), useReflections(), useInsights(), ...(couple ? [] : [goals]), ...(settings.energy ? [days, tags] : [])];
  const { arrange, page } = useLayout('me', useMeWidgets());
  return <Screen root title={me.display_name} audience="me" action={<>{arrange}<AccountButton alone /></>} loads={loads}>{page}</Screen>;
}
