import { useMine } from '@/features/account/session';
import { AccountButton } from '@/components/account-button';
import { Screen } from '@/components/ui';
import { useChildren, useKidBalances, useKidItems } from '@/features/kids/api';
import { ChildView } from '@/features/kids/child-view';
import { Waiting } from '@/features/kids/rewards';

/** For parents: what a child sees, as it is right now, and what waits for an answer. */
export default function Kids() {
  const all = useChildren();
  return (
    <Screen root title="Kids" audience={useMine().audience} action={<AccountButton />} loads={[all, useKidItems(), useKidBalances()]}>
      <Waiting items={all.data ?? []} />
      <ChildView />
    </Screen>
  );
}
