import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { usePots, useSteps } from '@/features/dashboard/data';
import { EstateCard, StepsCard } from '@/features/money/plan-cards';

/** Wills and the like: easy to find from Settings, and never in the way. */
export default function Papers() {
  const { partner } = useCouple();
  return (
    <Screen title="Family papers" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} loads={[usePots(), useSteps()]}>
      <StepsCard />
      <EstateCard />
    </Screen>
  );
}
