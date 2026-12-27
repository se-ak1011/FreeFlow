import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { Picker } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';
import { useBusinessWidgets } from '@/features/spaces/widgets';

export default function BusinessSpace() {
  const { me, partner, partnerName } = useCouple();
  const { all, list, business, choose } = useBusinessChoice();
  const { arrange, page } = useLayout('business', useBusinessWidgets());
  return (
    <Screen root premium title="Business" action={<>{business ? arrange : null}<AccountButton /></>} loads={[all]}
      audience={!business ? 'Your ideas, alone or together' : !partner && business.owner_id ? `${business.name} is yours` : business.owner_id ? `You both see ${business.name}. ${business.owner_id === me.id ? 'Only you' : `Only ${partnerName}`} can change it` : `${business.name} is shared with ${partnerName}`}>
      <Picker list={list} business={business} choose={choose} />
      {business ? page : null}
    </Screen>
  );
}
