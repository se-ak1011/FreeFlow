import { router } from 'expo-router';
import { AccountButton } from '@/components/account-button';
import { Button, Card, Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { checkIns, communicationProfiles, conversations, goals, submissions } from '@/features/us/api';
import { profileFields } from '@/features/us/content';
import { checkInStatus } from '@/features/us/status';
import { useLive } from '@/lib/data';

export default function UsDashboard() {
  const { me, partner, partnerName, relationship } = useCouple();
  const profiles = useLive(['profiles'], communicationProfiles);
  const allCheckIns = useLive(['check-ins'], checkIns);
  const submitted = useLive(['submissions'], submissions);
  const talks = useLive(['conversations'], conversations);
  const allGoals = useLive(['goals'], goals);

  const mine = profiles.data?.find((p) => p.user_id === me.id);
  const filled = profileFields.filter((f) => mine?.[f.key]).length;
  const checkIn = checkInStatus(allCheckIns.data ?? [], submitted.data ?? [], me.id, partnerName, relationship!.check_in_every_days);
  const openTalks = (talks.data ?? []).filter((c) => !c.completed_at);
  const activeGoals = (allGoals.data ?? []).filter((g) => g.status === 'active');

  return (
    <Screen root title="Us" audience={partner ? `Shared with ${partner.display_name}` : 'Shared once your partner joins'}
      action={<AccountButton />} loads={[profiles, allCheckIns, submitted, talks, allGoals]}>
      <Card tint>
        <T kind="heading">Hard to put into words?</T>
        <T>Paste a message or write down what you’re struggling to say. The interpreter looks at it with both your profiles in mind.</T>
        <Button label="Open the interpreter" icon="message-circle" onPress={() => router.push('/us/interpreter')} />
      </Card>

      {filled < profileFields.length ? (
        <List>
          <Row icon="user" title={filled ? 'Finish your communication profile' : 'Create your communication profile'}
            detail={`${filled} of ${profileFields.length} parts filled in. The more it knows, the better the interpreter gets.`} href="/us/profiles/edit" />
        </List>
      ) : null}

      <Section title="Check-in">
        <List><Row icon="heart" title={checkIn.title} detail={checkIn.detail} href="/us/check-ins" /></List>
      </Section>

      <Section title="Open conversations">
        {openTalks.length ? (
          <List>{openTalks.slice(0, 3).map((c) => <Row key={c.id} icon="message-square" title={c.title} href={{ pathname: '/us/conversations/[id]', params: { id: c.id } }} />)}</List>
        ) : <Empty text="No conversation open right now." />}
      </Section>

      <Section title="Working on">
        {activeGoals.length ? (
          <List>{activeGoals.slice(0, 3).map((g) => <Row key={g.id} icon="flag" title={g.title} href={{ pathname: '/us/goals/[id]', params: { id: g.id } }} />)}</List>
        ) : <Empty text="No goals or agreements yet." />}
      </Section>

      <Section title="Explore">
        <List>
          <Row icon="message-circle" title="Communication interpreter" href="/us/interpreter" />
          <Row icon="users" title="Communication profiles" href="/us/profiles" />
          <Row icon="message-square" title="Guided conversations" href="/us/conversations" />
          <Row icon="heart" title="Relationship check-ins" href="/us/check-ins" />
          <Row icon="flag" title="Goals and agreements" href="/us/goals" />
        </List>
      </Section>
    </Screen>
  );
}
