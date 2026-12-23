import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { IncomeCard, Picker, ReceiptsCard, TaxCard, TodosCard } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';

export default function TaxPot() {
  const { partnerName } = useCouple();
  const { all, list, business, choose } = useBusinessChoice();
  const { arrange, page } = useLayout('tax', business ? {
    tax: { title: 'Tax pot', icon: 'percent', node: <TaxCard key={business.id} business={business} />, full: true },
    income: { title: 'Money in', icon: 'arrow-down-left', node: <IncomeCard key={business.id} business={business} /> },
    todos: { title: 'To do', icon: 'check-square', node: <TodosCard key={business.id} business={business} /> },
    receipts: { title: 'Receipt vault', icon: 'camera', node: <ReceiptsCard key={business.id} business={business} />, full: true },
  } : {}, ['tax', 'receipts', 'income'].map((id) => ({ id })));
  return (
    <Screen root title="Tax pot" action={<>{business ? arrange : null}<AccountButton alone={Boolean(business?.owner_id)} /></>} loads={[all]} locked={Boolean(business?.owner_id)}
      audience={!business ? 'Your ideas, alone or together' : business.owner_id ? `Only you can see ${business.name}` : `${business.name} is shared with ${partnerName}`}>
      <Picker list={list} business={business} choose={choose} />
      {business ? page : null}
    </Screen>
  );
}
