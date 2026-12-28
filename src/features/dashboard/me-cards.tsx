import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BoardCard, Few, Hint, Item, More, useWayIn } from '@/components/board';
import { Field } from '@/components/forms';
import { Press } from '@/components/motion';
import { Button, Card, T, useAccent } from '@/components/ui';
import { NoteField } from '@/components/voice';
import { saveJournalEntry, saveReflection } from '@/features/me/api';
import { Skull } from '@/components/skull';
import { moods, reflectionKinds } from '@/features/me/content';
import { useAction } from '@/lib/data';
import { dayLabel, stampLabel, today } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { useInsights, useJournal, useReflections } from './data';

/** Tap a skull, add a few words if you like, done. What you saved earlier is folded away underneath. */
export function MoodCard() {
  const accent = useAccent();
  const { act, busy } = useAction();
  const thoughts = useReflections().data ?? [];
  const [mood, setMood] = useState<number | null>(null);
  const [body, setBody] = useState('');
  const chosen = moods.find((m) => m.value === mood);
  const { open, go, all } = useWayIn('/me/reflections');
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
            style={[styles.mood, mood === m.value ? accent.solid : { backgroundColor: accent.soft }]} onPress={() => { tick(); setMood(mood === m.value ? null : m.value); }}>
            <Skull mood={m.value} size={34} color={mood === m.value ? accent.on : accent.strong} behind={mood === m.value ? accent.fill : accent.soft} />
          </Press>
        ))}
      </View>
      {chosen ? (
        <>
          <Field label={`${chosen.label}. What’s behind it? (optional)`} multiline value={body} onChangeText={setBody} maxLength={10000} style={{ minHeight: 70 }} />
          <Button label="Save how I feel" busy={busy} onPress={() => void save()} />
        </>
      ) : null}
      <More label="Earlier feelings and thoughts">
        <Few items={thoughts.slice(0, 10)} max={3}>
          {(r) => <Item key={r.id} title={r.body} start={r.mood ? <Skull mood={r.mood} size={24} /> : undefined}
            detail={`${reflectionKinds.find((k) => k.value === r.kind)?.label}, ${stampLabel(r.created_at)}`} onPress={go} />}
        </Few>
        <Button small kind="soft" label={open ? 'Show less' : 'Write a reflection'} onPress={go} />
        {all}
      </More>
    </Card>
  );
}

/** Write in your journal without opening it, with the earlier entries underneath. */
export function JournalCard() {
  const entries = useJournal().data ?? [];
  const again = entries.some((e) => e.entry_date === today());
  const { act, busy } = useAction();
  const [body, setBody] = useState('');
  const [voice, setVoice] = useState<string | null>(null);
  const { open, go, all } = useWayIn('/me/journal');
  const save = async () => {
    if (!await act(() => saveJournalEntry({ entry_date: today(), title: '', body: body.trim() || 'Voice note', category: null, voice_path: voice }))) return;
    success();
    setBody('');
    setVoice(null);
  };
  return (
    <Card>
      <NoteField label="Journal" placeholder={again ? 'You wrote today. Anything else?' : 'How was today?'} value={body} onChangeText={setBody} maxLength={20000} style={{ minHeight: 76 }} voice={voice} onVoice={setVoice} />
      {body.trim() || voice ? <Button label="Save to journal" busy={busy} onPress={() => void save()} /> : null}
      {entries.length ? (
        <More label={entries.length === 1 ? '1 entry' : `${entries.length} entries`}>
          <Few items={entries.slice(0, 10)} max={3}>
            {(e) => <Item key={e.id} title={e.title || e.body} detail={dayLabel(e.entry_date)} onPress={() => router.push({ pathname: '/me/journal/[id]', params: { id: e.id } }, { withAnchor: true })} />}
          </Few>
          <Button small kind="soft" label={open ? 'Show less' : 'My whole journal'} onPress={go} />
          {all}
        </More>
      ) : null}
    </Card>
  );
}

export function InsightsCard() {
  const latest = useInsights().data?.[0];
  return (
    <BoardCard title="Insights" icon="compass" tone="aubergine" href="/me/insights">
      {latest ? <Item title={latest.prompt} detail={stampLabel(latest.created_at)} onPress={() => router.push({ pathname: '/me/insights/[id]', params: { id: latest.id } }, { withAnchor: true })} />
        : <Hint>Ask Flow what patterns it sees.</Hint>}
      <Button small premium kind="soft" label="Look for a pattern" onPress={() => router.push('/me/insights', { withAnchor: true })} />
    </BoardCard>
  );
}

const styles = StyleSheet.create({
  mood: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
