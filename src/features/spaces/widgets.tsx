import type { Widget } from '@/components/layout';
import { useCouple } from '@/features/account/session';
import { AboutCard, IncomeCard, ReceiptsCard, TaxCard, TodosCard } from '@/features/business/cards';
import { useBusinessChoice } from '@/features/business/choice';
import { PhotosCard } from '@/features/business/photos';
import { PlanCard } from '@/features/business/plan';
import { useBusinessCalendar } from '@/features/business/use-calendar';
import { Week } from '@/features/calendar/week-card';
import { ShoppingCard, TasksCard } from '@/features/dashboard/household-cards';
import { InsightsCard, JournalCard, MoodCard } from '@/features/dashboard/me-cards';
import { CheckInCard, ConversationsCard, GoalsCard, InterpreterCard, ProfilesCard } from '@/features/dashboard/us-cards';
import { EnergyCard } from '@/features/energy/cards';
import { useChildren } from '@/features/kids/api';
import { KidsCard } from '@/features/kids/start';
import { LockedCard } from '@/features/locked/card';
import { MealsCard } from '@/features/meals/card';
import { ChildrenCard, EnoughCard, IdeasCard, OutlookCard, TargetsCard } from '@/features/money/plan-cards';

/** The cards that each space can have, for its own page and for where it unfolds on Home. */
type Widgets = Record<string, Widget | false>;

export function useHouseholdWidgets(): Widgets {
  const hasKids = Boolean(useChildren().data?.length);
  return {
    tasks: { title: 'Tasks', icon: 'check-square', node: <TasksCard /> },
    shopping: { title: 'Shopping', icon: 'shopping-cart', node: <ShoppingCard /> },
    meals: { title: 'Meals', icon: 'coffee', node: <MealsCard /> },
    codes: { title: 'Locked notes', icon: 'lock', node: <LockedCard />, href: '/locked' },
    // Set up in Settings. It only takes room for people who use it.
    kids: hasKids && { title: 'Kids', icon: 'smile', node: <KidsCard />, full: true },
  };
}

export const usWidgets: Widgets = {
    interpreter: { title: 'Interpreter', icon: 'message-circle', node: <InterpreterCard />, full: true },
    checkin: { title: 'Check-in', icon: 'heart', node: <CheckInCard /> },
    conversations: { title: 'Conversations', icon: 'message-square', node: <ConversationsCard /> },
    profiles: { title: 'Profiles', icon: 'users', node: <ProfilesCard /> },
    goals: { title: 'Goals', icon: 'flag', node: <GoalsCard /> },
  };

export function useMeWidgets(): Widgets {
  const { settings } = useCouple();
  return {
    energy: settings.energy && { title: 'My energy', icon: 'battery-charging', node: <EnergyCard />, full: true },
    mood: { title: 'How do you feel', icon: 'smile', node: <MoodCard />, full: true },
    journal: { title: 'Journal', icon: 'book-open', node: <JournalCard />, full: true },
    insights: { title: 'Insights', icon: 'compass', node: <InsightsCard />, full: true },
  };
}

const BusinessWeek = () => <Week of="work" calendar={useBusinessCalendar()} href="/business/calendar" />;

export function useBusinessWidgets(): Widgets {
  const { business } = useBusinessChoice();
  return business ? {
    about: { title: 'About', icon: 'briefcase', node: <AboutCard key={business.id} business={business} />, full: true },
    plan: { title: 'Plan and research', icon: 'map', node: <PlanCard key={business.id} business={business} />, full: true },
    calendar: { title: 'Calendar', icon: 'calendar', node: <BusinessWeek />, full: true },
    todos: { title: 'To do', icon: 'check-square', node: <TodosCard key={business.id} business={business} /> },
    income: { title: 'Money in', icon: 'arrow-down-left', node: <IncomeCard key={business.id} business={business} /> },
    photos: { title: 'Photos and notes', icon: 'image', node: <PhotosCard key={business.id} business={business} />, full: true },
  } : {};
}

export function useTaxWidgets(): Widgets {
  const { business } = useBusinessChoice();
  return business ? {
    tax: { title: 'Tax pot', icon: 'percent', node: <TaxCard key={business.id} business={business} />, full: true },
    receipts: { title: 'Receipt vault', icon: 'camera', node: <ReceiptsCard key={business.id} business={business} />, full: true },
  } : {};
}

/** The first page of Money is in features/money/present.tsx. */
export const futureWidgets: Widgets = {
    outlook: { title: 'Where we’re heading', icon: 'trending-up', full: true, node: <OutlookCard /> },
    targets: { title: 'Savings targets', icon: 'target', full: true, node: <TargetsCard on="future" /> },
    enough: { title: 'Enough to live on', icon: 'sun', full: true, node: <EnoughCard /> },
    ideas: { title: 'Worth a look', icon: 'compass', full: true, node: <IdeasCard /> },
  };

export const generationsWidgets: Widgets = {
    targets: { title: 'Savings targets', icon: 'target', full: true, node: <TargetsCard on="generations" /> },
    children: { title: 'For the children', icon: 'gift', full: true, node: <ChildrenCard /> },
  };
