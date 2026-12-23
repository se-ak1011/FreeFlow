import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useCompletedTasks, useEvents, useGoals, useHouseholdNotes, useLists, useMoney, useOpenTasks, useQuickNotes } from '@/features/dashboard/data';
import { EventsCard, InfoCard, PlansChart, RemindersCard, ShoppingCard, TasksCard } from '@/features/dashboard/household-cards';
import { MoneyGlance } from '@/features/money/glance';
import { NotesCard } from '@/features/notes/notes-card';

export default function HouseholdDashboard() {
  const { partner } = useCouple();
  const loads = [useOpenTasks(), useCompletedTasks(), useEvents(), useLists(), useHouseholdNotes(), useGoals(), useMoney(), useQuickNotes()];
  const { arrange, page } = useLayout('household', {
    plans: { title: 'How our plans are going', icon: 'pie-chart', node: (chart) => <PlansChart chart={chart} />, full: true },
    tasks: { title: 'Tasks', icon: 'check-square', node: <TasksCard /> },
    shopping: { title: 'Shopping', icon: 'shopping-cart', node: <ShoppingCard /> },
    reminders: { title: 'Reminders', icon: 'bell', node: <RemindersCard /> },
    events: { title: 'Coming up', icon: 'calendar', node: <EventsCard /> },
    info: { title: 'Good to know', icon: 'info', node: <InfoCard /> },
    money: { title: 'Money', icon: 'credit-card', node: <MoneyGlance /> },
    notes: { title: 'Quick notes', icon: 'edit-3', node: <NotesCard /> },
  }, [{ id: 'plans', chart: 'ring' }, { id: 'tasks' }, { id: 'shopping' }, { id: 'reminders' }, { id: 'events' }, { id: 'info' }, { id: 'money' }]);
  return (
    <Screen root title="Household" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} action={<>{arrange}<AccountButton /></>} loads={loads}>
      {page}
    </Screen>
  );
}
