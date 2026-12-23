import { AccountButton } from '@/components/account-button';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useCheckIns, useConversations, useGoals, useProfiles, useSubmissions } from '@/features/dashboard/data';
import { CheckInCard, ConversationsCard, GoalsCard, InterpreterCard, ProfilesCard } from '@/features/dashboard/us-cards';

export default function UsDashboard() {
  const { partner } = useCouple();
  const loads = [useProfiles(), useCheckIns(), useSubmissions(), useConversations(), useGoals()];
  const { arrange, page } = useLayout('us', {
    interpreter: { title: 'Interpreter', icon: 'message-circle', node: <InterpreterCard />, full: true },
    checkin: { title: 'Check-in', icon: 'heart', node: <CheckInCard /> },
    conversations: { title: 'Conversations', icon: 'message-square', node: <ConversationsCard /> },
    profiles: { title: 'Profiles', icon: 'users', node: <ProfilesCard /> },
    goals: { title: 'Goals', icon: 'flag', node: <GoalsCard /> },
  }, [{ id: 'interpreter' }, { id: 'checkin' }, { id: 'conversations' }, { id: 'profiles' }, { id: 'goals', wide: true }]);
  return (
    <Screen root title="Us" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'} action={<>{arrange}<AccountButton /></>} loads={loads}>
      {page}
    </Screen>
  );
}
