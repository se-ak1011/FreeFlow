import { router } from 'expo-router';
import { AccountButton } from '@/components/account-button';
import { Button, Card, List, Row, Screen, Section, T, Tile, Tiles } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { checkIns, communicationProfiles, conversations, goals, submissions } from '@/features/us/api';
import { profileFields } from '@/features/us/content';
import { GoalRow } from '@/features/us/goal-row';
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

      <Tiles>
        <Tile icon="heart" tone="plum" title="Check-ins" detail={checkIn.title} href="/us/check-ins" />
        <Tile icon="message-square" tone="periwinkle" title="Conversations" href="/us/conversations"
          detail={openTalks.length ? `${openTalks.length} open` : 'Guided questions for the two of you'} />
        <Tile icon="flag" tone="violet" title="Goals" href="/us/goals" detail={activeGoals.length ? `${activeGoals.length} active` : 'And what you have agreed'} />
        <Tile icon="users" tone="lilac" title="Profiles" href="/us/profiles"
          detail={filled < profileFields.length ? `Yours: ${filled} of ${profileFields.length} parts` : 'Yours is complete'} />
      </Tiles>

      {openTalks.length ? (
        <Section title="Open conversations">
          <List>{openTalks.slice(0, 3).map((c) => <Row key={c.id} icon="message-square" tone="periwinkle" title={c.title} href={{ pathname: '/us/conversations/[id]', params: { id: c.id } }} />)}</List>
        </Section>
      ) : null}

      {activeGoals.length ? (
        <Section title="Working on">
          <List>{activeGoals.slice(0, 3).map((g) => <GoalRow key={g.id} goal={g} />)}</List>
        </Section>
      ) : null}
    </Screen>
  );
}
