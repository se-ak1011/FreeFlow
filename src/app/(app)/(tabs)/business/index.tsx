import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { Picker } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';
import { useBusinessWidgets } from '@/features/spaces/widgets';

export default function BusinessSpace() {
  const { partnerName } = useCouple();
  const { all, list, business, choose } = useBusinessChoice();
  const { arrange, page } = useLayout('business', useBusinessWidgets());
  return (
    <Screen root title="Business" action={<>{business ? arrange : null}<AccountButton alone={Boolean(business?.owner_id)} /></>} loads={[all]} locked={Boolean(business?.owner_id)}
      audience={!business ? 'Your ideas, alone or together' : business.owner_id ? `Only you can see ${business.name}` : `${business.name} is shared with ${partnerName}`}>
      <Picker list={list} business={business} choose={choose} />
      {business ? page : null}
    </Screen>
  );
}
