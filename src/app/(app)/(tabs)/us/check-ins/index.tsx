import { router } from 'expo-router';
import { Button, Card, Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { checkIns, startCheckIn, submissions } from '@/features/us/api';
import { OwnCheckIn } from '@/features/us/alone';
import { checkInStatus, stageOf } from '@/features/us/status';
import { useAction, useLive } from '@/lib/data';
import { stampLabel } from '@/lib/dates';

export default function CheckIns() {
  const { me, partner, partnerName, relationship, relationshipId } = useCouple();
  const all = useLive(['check-ins'], checkIns);
  const submitted = useLive(['submissions'], submissions);
  const { act, busy } = useAction();
  const status = checkInStatus(all.data ?? [], submitted.data ?? [], me.id, partnerName, relationship!.check_in_every_days);
  const latest = all.data?.[0];
  const finished = !latest || stageOf(latest.id, submitted.data ?? [], me.id) === 'together';
  const stageText = { answer: 'Not answered yet', waiting: `Waiting for ${partnerName}`, together: 'Read together' };
  const open = (id: string) => router.push({ pathname: '/us/check-ins/[id]', params: { id } });

  return (
    <Screen title="Relationship check-ins" audience={partner ? 'Answers open to you both at the same time' : 'me'} loads={[all, submitted]}>
      {partner ? <Card tint>
        <T kind="heading">{status.title}</T>
        <T>{status.detail}</T>
        <Button label={finished ? 'Start a check-in' : 'Open check-in'} busy={busy}
          onPress={() => (finished ? act(async () => open(await startCheckIn(relationshipId))) : open(latest.id))} />
      </Card> : <Card tint><T kind="heading">Check in with yourself</T><OwnCheckIn /><T kind="small">Once your partner is in the app, you can both answer a few questions and read them together.</T></Card>}
      {partner || all.data?.length ? <Section title="Looking back">
        {all.data?.length ? (
          <List>
            {all.data.map((c) => <Row key={c.id} icon="heart" title={stampLabel(c.created_at)} detail={stageText[stageOf(c.id, submitted.data ?? [], me.id)]} onPress={() => open(c.id)} />)}
          </List>
        ) : <Empty text="Past check-ins stay here, so you can see how things change." />}
      </Section> : null}
    </Screen>
  );
}
