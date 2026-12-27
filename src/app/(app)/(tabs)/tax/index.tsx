import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { Picker } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';
import { useSeenBy } from '@/features/business/whose';
import { useTaxWidgets } from '@/features/spaces/widgets';

export default function TaxPot() {
  const { all, list, business, choose } = useBusinessChoice();
  const { arrange, page } = useLayout('tax', useTaxWidgets());
  return (
    <Screen root premium title="Tax pot" action={<>{business ? arrange : null}<AccountButton /></>} loads={[all]}
      audience={useSeenBy(business)}>
      <Picker list={list} business={business} choose={choose} />
      {business ? page : null}
    </Screen>
  );
}
