import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AccountButton } from '@/components/account-button';
import { Press } from '@/components/motion';
import { Button, Card, Empty, List, Row, Screen, Section, T, Tile, Tiles } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { insights, journalEntries, reflections } from '@/features/me/api';
import { moods, reflectionKinds } from '@/features/me/content';
import { useLive } from '@/lib/data';
import { dayLabel, stampLabel, today } from '@/lib/dates';
import { tick } from '@/lib/haptics';
import { accents } from '@/theme';

export default function MeDashboard() {
  const { me } = useCouple();
  const journal = useLive(['journal'], journalEntries);
  const thoughts = useLive(['reflections'], reflections);
  const ai = useLive(['insights'], insights);
  const wroteToday = journal.data?.some((e) => e.entry_date === today());
  return (
    <Screen root title={me.display_name} audience="me" action={<AccountButton alone />} loads={[journal, thoughts, ai]}>
      <Card>
        <T kind="heading">How do you feel right now?</T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {moods.map((m) => (
            <Press key={m.value} accessibilityRole="button" accessibilityLabel={m.label} style={styles.mood}
              onPress={() => { tick(); router.push({ pathname: '/me/reflections', params: { mood: m.value } }); }}>
              <T style={styles.face}>{m.face}</T>
            </Press>
          ))}
        </View>
      </Card>
      <Card tint>
        <T kind="heading">{wroteToday ? 'You wrote today' : 'How was today?'}</T>
        <T>{wroteToday ? 'There’s always room for another thought.' : 'A few lines are enough.'}</T>
        <Button label="Write in your journal" icon="edit-3" onPress={() => router.push({ pathname: '/me/journal/[id]', params: { id: 'new' } })} />
      </Card>
      <Tiles>
        <Tile icon="book-open" tone="indigo" title="Journal" detail="Only yours to read" href="/me/journal" />
        <Tile icon="sun" tone="lilac" title="Reflections" detail="A feeling or a thought" href="/me/reflections" />
        <Tile icon="compass" tone="aubergine" title="Insights" detail={ai.data?.[0] ? `Last one: ${stampLabel(ai.data[0].created_at)}` : 'Explore your patterns'} href="/me/insights" />
        <Tile icon="edit-3" tone="plum" title="Quick notes" detail="Yours and shared ones" href="/notes" />
      </Tiles>
      <Section title="Recent journal">
        {journal.data?.length ? (
          <List>{journal.data.slice(0, 3).map((e) => <Row key={e.id} icon="book-open" title={e.title || e.body.slice(0, 60)} detail={dayLabel(e.entry_date)} href={{ pathname: '/me/journal/[id]', params: { id: e.id } }} />)}</List>
        ) : <Empty text="Your entries will appear here." />}
      </Section>
      <Section title="Recent reflections">
        {thoughts.data?.length ? (
          <List>{thoughts.data.slice(0, 3).map((r) => <Row key={r.id} icon="sun" tone="lilac" title={r.body.slice(0, 60)} detail={`${reflectionKinds.find((k) => k.value === r.kind)?.label}, ${stampLabel(r.created_at)}`} href="/me/reflections" />)}</List>
        ) : <Empty text="Capture an emotion, a thought or a goal in a sentence or two." />}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mood: { width: 54, height: 54, borderRadius: 27, backgroundColor: accents.me.soft, alignItems: 'center', justifyContent: 'center' },
  face: { fontSize: 28, lineHeight: 36 },
});
