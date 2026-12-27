import { router } from 'expo-router';
import { Button, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { helplines } from '@/features/us/bridge';
import { CallNote, Emergency, Lines } from '@/features/us/support';

export default function Help() {
  const { couple } = useCouple();
  const [abuse, more] = [helplines.filter((l) => l.for.includes('control') && l.name !== 'Samaritans'), helplines.filter((l) => !l.for.includes('control') || l.name === 'Samaritans')];
  return (
    <Screen title="Get help" action={<Button small kind="soft" icon="x" label="Leave this page" onPress={() => router.replace('/home')} />}>
      <T>For when something is more than a disagreement. Nobody sees that you were here, and you don’t have to be sure to call.</T>
      <Emergency />
      <Section title={couple ? 'If your partner hurts, scares or controls you' : 'If someone close hurts, scares or controls you'}><Lines of={abuse} /></Section>
      <Section title="More people who listen"><Lines of={more} /></Section>
      <CallNote />
    </Screen>
  );
}
