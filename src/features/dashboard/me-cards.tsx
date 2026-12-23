import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BoardCard, Few, Hint, Item } from '@/components/board';
import { Field } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Card, Section, T, useAccent } from '@/components/ui';
import { saveJournalEntry, saveReflection } from '@/features/me/api';
import { moods, reflectionKinds } from '@/features/me/content';
import { useAction } from '@/lib/data';
import { dayLabel, stampLabel, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { useInsights, useJournal, useReflections } from './data';

/** Tap a face, add a few words if you like, done. */
export function MoodCard() {
  const accent = useAccent();
  const { act, busy } = useAction();
  const [mood, setMood] = useState<number | null>(null);
  const [body, setBody] = useState('');
  const chosen = moods.find((m) => m.value === mood);
  const save = async () => {
    if (!await act(() => saveReflection({ kind: 'emotion', mood, body: body.trim() || chosen!.label }))) return;
    success();
    setMood(null);
    setBody('');
  };
  return (
    <Card>
      <T kind="heading">How do you feel right now?</T>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessibilityRole="radiogroup">
        {moods.map((m) => (
          <Press key={m.value} accessibilityRole="radio" accessibilityLabel={m.label} accessibilityState={{ checked: mood === m.value }} aria-checked={mood === m.value}
            style={[styles.mood, { backgroundColor: mood === m.value ? accent.strong : accent.soft }]} onPress={() => { tick(); setMood(mood === m.value ? null : m.value); }}>
            <T style={styles.face}>{m.face}</T>
          </Press>
        ))}
      </View>
      {chosen ? (
        <>
          <Field label={`${chosen.label}. What’s behind it? (optional)`} multiline value={body} onChangeText={setBody} maxLength={10000} style={{ minHeight: 70 }} />
          <Button label="Save how I feel" busy={busy} onPress={() => void save()} />
        </>
      ) : null}
    </Card>
  );
}

/** Write in your journal without opening it. */
export function WriteCard() {
  const again = useJournal().data?.some((e) => e.entry_date === today());
  const { act, busy } = useAction();
  const [body, setBody] = useState('');
  const save = async () => {
    if (!await act(() => saveJournalEntry({ entry_date: today(), title: '', body: body.trim(), category: null }))) return;
    success();
    setBody('');
  };
  return (
    <Section title={again ? 'You wrote today. Anything else?' : 'How was today?'}>
      <Card>
        <Field label="Dear journal" multiline value={body} onChangeText={setBody} maxLength={20000} style={{ minHeight: 76 }} />
        {body.trim() ? <Button label="Save to journal" busy={busy} onPress={() => void save()} /> : null}
      </Card>
    </Section>
  );
}

export function JournalCard() {
  const entries = useJournal().data ?? [];
  return (
    <BoardCard title="Journal" icon="book-open" tone="indigo" href="/me/journal">
      <Few items={entries.slice(0, 10)} max={3}>
        {(e) => <Item key={e.id} title={e.title || e.body} detail={dayLabel(e.entry_date)} onPress={() => router.push({ pathname: '/me/journal/[id]', params: { id: e.id } }, { withAnchor: true })} />}
      </Few>
      {entries.length ? null : <Hint>Your entries are kept here, for your eyes only.</Hint>}
    </BoardCard>
  );
}

export function InsightsCard() {
  const latest = useInsights().data?.[0];
  return (
    <BoardCard title="Insights" icon="compass" tone="aubergine" href="/me/insights">
      {latest ? <Item title={latest.prompt} detail={stampLabel(latest.created_at)} onPress={() => router.push({ pathname: '/me/insights/[id]', params: { id: latest.id } }, { withAnchor: true })} />
        : <Hint>Ask the AI what patterns it sees.</Hint>}
    </BoardCard>
  );
}

export function ReflectionsCard() {
  const thoughts = useReflections().data ?? [];
  return (
    <BoardCard title="Reflections" icon="sun" tone="lilac" href="/me/reflections">
      <Few items={thoughts.slice(0, 10)} max={3}>
        {(r) => <Item key={r.id} title={`${moods.find((m) => m.value === r.mood)?.face ?? ''} ${r.body}`.trim()}
          detail={`${reflectionKinds.find((k) => k.value === r.kind)?.label}, ${stampLabel(r.created_at)}`} onPress={() => router.push('/me/reflections', { withAnchor: true })} />}
      </Few>
      {thoughts.length ? null : <Hint>A feeling, a thought, something hard.</Hint>}
    </BoardCard>
  );
}

const styles = StyleSheet.create({
  mood: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  face: { fontSize: 27, lineHeight: 35 },
});
