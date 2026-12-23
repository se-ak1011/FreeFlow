import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { AboutCard, IncomeCard, Picker, PotGlance, ReceiptsCard, TodosCard } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';
import { TodayCard } from '@/features/energy/cards';

export default function BusinessSpace() {
  const { partnerName, settings } = useCouple();
  const { all, list, business, choose } = useBusinessChoice();
  const { arrange, page } = useLayout('business', business ? {
    about: { title: 'About', icon: 'briefcase', node: <AboutCard key={business.id} business={business} />, full: true },
    energy: settings.energy && { title: 'My energy today', icon: 'battery-charging', node: <TodayCard />, full: true },
    todos: { title: 'To do', icon: 'check-square', node: <TodosCard key={business.id} business={business} /> },
    income: { title: 'Money in', icon: 'arrow-down-left', node: <IncomeCard key={business.id} business={business} /> },
    pot: { title: 'Tax pot total', icon: 'percent', node: <PotGlance /> },
    receipts: { title: 'Receipt vault', icon: 'camera', node: <ReceiptsCard key={business.id} business={business} />, full: true },
  } : {}, ['about', 'energy', 'income', 'todos', 'pot'].map((id) => ({ id })));
  return (
    <Screen root title="Business" action={<>{business ? arrange : null}<AccountButton alone={Boolean(business?.owner_id)} /></>} loads={[all]} locked={Boolean(business?.owner_id)}
      audience={!business ? 'Your ideas, alone or together' : business.owner_id ? `Only you can see ${business.name}` : `${business.name} is shared with ${partnerName}`}>
      <Picker list={list} business={business} choose={choose} />
      {business ? page : null}
    </Screen>
  );
}
