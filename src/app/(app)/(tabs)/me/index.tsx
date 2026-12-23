import { router } from 'expo-router';
import { AccountButton } from '@/components/account-button';
import { Button, Card, Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { insights, journalEntries, reflections } from '@/features/me/api';
import { reflectionKinds } from '@/features/me/content';
import { useLive } from '@/lib/data';
import { dayLabel, stampLabel, today } from '@/lib/dates';

export default function MeDashboard() {
  const { me } = useCouple();
  const journal = useLive(['journal'], journalEntries);
  const thoughts = useLive(['reflections'], reflections);
  const ai = useLive(['insights'], insights);
  const wroteToday = journal.data?.some((e) => e.entry_date === today());
  return (
    <Screen root title={me.display_name} audience="me" action={<AccountButton />} loads={[journal, thoughts, ai]}>
      <Card tint>
        <T kind="heading">{wroteToday ? 'You wrote today' : 'How was today?'}</T>
        <T>{wroteToday ? 'There’s always room for another thought.' : 'A few lines are enough.'}</T>
        <Button label="Write in your journal" icon="edit-3" onPress={() => router.push({ pathname: '/me/journal/[id]', params: { id: 'new' } })} />
      </Card>
      <Section title="Recent journal">
        {journal.data?.length ? (
          <List>{journal.data.slice(0, 3).map((e) => <Row key={e.id} title={e.title || e.body.slice(0, 60)} detail={dayLabel(e.entry_date)} href={{ pathname: '/me/journal/[id]', params: { id: e.id } }} />)}</List>
        ) : <Empty text="Your entries will appear here." />}
      </Section>
      <Section title="Recent reflections">
        {thoughts.data?.length ? (
          <List>{thoughts.data.slice(0, 3).map((r) => <Row key={r.id} title={r.body.slice(0, 60)} detail={`${reflectionKinds.find((k) => k.value === r.kind)?.label}, ${stampLabel(r.created_at)}`} href="/me/reflections" />)}</List>
        ) : <Empty text="Capture an emotion, a thought or a goal in a sentence or two." />}
      </Section>
      <Section title="Your space">
        <List>
          <Row icon="book-open" title="Private journal" href="/me/journal" />
          <Row icon="sun" title="Personal reflections" href="/me/reflections" />
          <Row icon="compass" title="Individual insights" detail={ai.data?.[0] ? `Last one: ${stampLabel(ai.data[0].created_at)}` : undefined} href="/me/insights" />
        </List>
      </Section>
    </Screen>
  );
}
