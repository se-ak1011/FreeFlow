import { Screen } from '@/components/ui';
import { useMine } from '@/features/account/session';
import { usePots, useSteps } from '@/features/dashboard/data';
import { EstateCard, StepsCard } from '@/features/money/plan-cards';

/** Wills and the like: easy to find from Settings, and never in the way. */
export default function Papers() {
  const { audience } = useMine();
  return (
    <Screen title="Family papers" audience={audience} loads={[usePots(), useSteps()]}>
      <StepsCard />
      <EstateCard />
    </Screen>
  );
}
