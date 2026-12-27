import { router, useLocalSearchParams } from 'expo-router';
import { AccountButton } from '@/components/account-button';
import { Segments } from '@/components/forms';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple, useMine } from '@/features/account/session';
import { useMoney, usePots } from '@/features/dashboard/data';
import { usePresentMoney } from '@/features/money/present';
import { futureWidgets, generationsWidgets } from '@/features/spaces/widgets';

const times = [{ value: 'present', label: 'Present' }, { value: 'future', label: 'Future', premium: true }, { value: 'generations', label: 'Generational', premium: true }] as const;
type Time = (typeof times)[number]['value'];

export default function Money() {
  const asked = useLocalSearchParams<{ time?: string }>().time;
  const time = times.find((t) => t.value === asked)?.value ?? 'present';
  const setTime = (next: Time) => router.setParams({ time: next });
  const { audience: own } = useMine();
  const audience = useCouple().kind === 'housemates' ? 'Only you can see this, apart from the house bills' : own;
  const all = useMoney();
  const pots = usePots();
  const { widgets, sheet } = usePresentMoney();
  const present = useLayout('money', widgets);
  const future = useLayout('future', futureWidgets);
  const generations = useLayout('generations', generationsWidgets);
  const { arrange, page } = { present, future, generations }[time];

  return (
    <>
      <Screen root title="Money" audience={audience} action={<>{arrange}<AccountButton /></>} loads={[all, pots]}>
        <Segments name="Which money" options={times} value={time} onChange={setTime} />
        {page}
      </Screen>
      {sheet}
    </>
  );
}
