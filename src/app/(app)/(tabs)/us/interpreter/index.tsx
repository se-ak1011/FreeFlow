import { Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { communicationProfiles, interpretations } from '@/features/us/api';
import { InterpreterForm } from '@/features/us/interpreter-form';
import { useLive } from '@/lib/data';
import { stampLabel } from '@/lib/dates';

export default function Interpreter() {
  const { me, partner, nameOf } = useCouple();
  const history = useLive(['interpretations'], interpretations);
  const profiles = useLive(['profiles'], communicationProfiles);
  const missing = [
    !profiles.data?.some((p) => p.user_id === me.id) && 'you',
    partner && !profiles.data?.some((p) => p.user_id === partner.id) && partner.display_name,
  ].filter(Boolean);

  return (
    <Screen locked title="Interpreter" audience="Private to you until you share a result" loads={[history, profiles]}>
      <InterpreterForm />
      {profiles.data && missing.length ? (
        <T kind="small">No communication profile yet for {missing.join(' and ')}. The interpreter works without it, but says less about how things may land.</T>
      ) : null}
      <Section title="Earlier">
        {history.data?.length ? (
          <List>
            {history.data.map((i) => (
              <Row key={i.id} icon={i.direction === 'outgoing' ? 'arrow-up-right' : 'arrow-down-left'} title={i.message.slice(0, 70)}
                detail={`${stampLabel(i.created_at)}${i.author_id !== me.id ? `, shared by ${nameOf(i.author_id)}` : i.shared ? ', shared' : ''}`}
                href={{ pathname: '/us/interpreter/[id]', params: { id: i.id } }} />
            ))}
          </List>
        ) : <Empty text="Your interpretations will be kept here." />}
      </Section>
    </Screen>
  );
}
