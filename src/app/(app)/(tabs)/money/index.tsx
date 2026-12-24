import { router, useLocalSearchParams } from 'expo-router';
import { AccountButton } from '@/components/account-button';
import { Segments } from '@/components/forms';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useMoney, usePots, useSteps, useWishes } from '@/features/dashboard/data';
import { StartCard } from '@/features/money/plan-cards';
import { usePresentMoney } from '@/features/money/present';
import { futureWidgets, generationsWidgets } from '@/features/spaces/widgets';

const times = [{ value: 'present', label: 'Present' }, { value: 'future', label: 'Future' }, { value: 'generations', label: 'Generational' }] as const;
type Time = (typeof times)[number]['value'];

export default function Money() {
  const asked = useLocalSearchParams<{ time?: string }>().time;
  const time = times.find((t) => t.value === asked)?.value ?? 'present';
  const setTime = (next: Time) => router.setParams({ time: next });
  const { partner } = useCouple();
  const all = useMoney();
  const pots = usePots();
  const steps = useSteps();
  const wishes = useWishes();
  const { widgets, sheet } = usePresentMoney();
  const present = useLayout('money', widgets);
  const future = useLayout('future', futureWidgets);
  const generations = useLayout('generations', generationsWidgets);
  const { arrange, page } = { present, future, generations }[time];

  return (
    <>
      <Screen root title="Money" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} action={<>{arrange}<AccountButton /></>} loads={[all, pots, steps, wishes]}>
        <Segments name="Which money" options={times} value={time} onChange={setTime} />
        {time !== 'present' && pots.data && !pots.data.length ? <StartCard onStart={() => setTime('present')} /> : null}
        {page}
      </Screen>
      {sheet}
    </>
  );
}
