import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { AllTodosCard, PotGlance } from '@/features/business/cards';
import {
  useBusinesses, useCheckIns, useCompletedTasks, useConversations, useEvents, useGoals, useHouseholdNotes, useJournal, useLists, useMoney, useOpenTasks, useQuickNotes, useSubmissions,
} from '@/features/dashboard/data';
import { EventsCard, InfoCard, PlansChart, RemindersCard, ShoppingCard, TasksCard } from '@/features/dashboard/household-cards';
import { JournalCard, MoodCard, WriteCard } from '@/features/dashboard/me-cards';
import { PileCard } from '@/features/dashboard/pile-card';
import { CheckInCard, ConversationsCard, GoalsCard, InterpreterCard } from '@/features/dashboard/us-cards';
import { MoneyGlance } from '@/features/money/glance';
import { NotesCard } from '@/features/notes/notes-card';

function greeting() {
  const hour = new Date().getHours();
  return hour < 5 ? 'Hello' : hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';
}

/** Your own mix of cards from every space. */
export default function HomeDashboard() {
  const { me, settings } = useCouple();
  const businesses = useBusinesses();
  const loads = [
    useOpenTasks(), useCompletedTasks(), useEvents(), useLists(), useHouseholdNotes(), useGoals(), useCheckIns(), useSubmissions(), useConversations(),
    useMoney(), useQuickNotes(), useJournal(), ...(settings.business ? [businesses] : []),
  ];
  const { arrange, page } = useLayout('home', {
    piles: { title: 'What’s piling up', icon: 'layers', node: (chart) => <PileCard chart={chart} />, full: true },
    tasks: { title: 'My tasks', icon: 'check-square', node: <TasksCard own /> },
    events: { title: 'Coming up', icon: 'calendar', node: <EventsCard /> },
    notes: { title: 'Quick notes', icon: 'edit-3', node: <NotesCard /> },
    shopping: { title: 'Shopping', icon: 'shopping-cart', node: <ShoppingCard /> },
    money: { title: 'Money', icon: 'credit-card', node: <MoneyGlance /> },
    business: settings.business && { title: 'Business', icon: 'briefcase', node: <AllTodosCard /> },
    pot: settings.business && { title: 'Tax pot', icon: 'percent', node: <PotGlance /> },
    mood: { title: 'How do you feel', icon: 'smile', node: <MoodCard />, full: true },
    write: { title: 'Write in your journal', icon: 'edit-2', node: <WriteCard />, full: true },
    journal: { title: 'Journal', icon: 'book-open', node: <JournalCard /> },
    reminders: { title: 'Reminders', icon: 'bell', node: <RemindersCard /> },
    info: { title: 'Good to know', icon: 'info', node: <InfoCard /> },
    checkin: { title: 'Check-in', icon: 'heart', node: <CheckInCard /> },
    conversations: { title: 'Conversations', icon: 'message-square', node: <ConversationsCard /> },
    goals: { title: 'Goals', icon: 'flag', node: <GoalsCard /> },
    interpreter: { title: 'Interpreter', icon: 'message-circle', node: <InterpreterCard />, full: true },
    plans: { title: 'How our plans are going', icon: 'pie-chart', node: (chart) => <PlansChart chart={chart} />, full: true },
  }, [{ id: 'piles', chart: 'piles' }, { id: 'tasks' }, { id: 'events' }, { id: 'shopping' }, { id: 'notes' }, { id: 'business' }, { id: 'pot' }, { id: 'money' }, { id: 'checkin' }, { id: 'mood' }]);
  return (
    <Screen root title={`${greeting()}, ${me.display_name}`} audience="Arranged your way" locked action={<>{arrange}<AccountButton alone /></>} loads={loads}>
      {page}
    </Screen>
  );
}
