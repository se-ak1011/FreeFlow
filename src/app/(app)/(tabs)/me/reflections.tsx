import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Chips, Field, Sheet } from '@/components/forms';
import { Button, Empty, List, Row, Screen, Section, useAccent } from '@/components/ui';
import { deleteReflection, reflections, saveReflection, type ReflectionDraft } from '@/features/me/api';
import { Skull } from '@/components/skull';
import { useCouple } from '@/features/account/session';
import { moods, reflectionKinds } from '@/features/me/content';
import { useAction, useLive } from '@/lib/data';
import { stampLabel } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import type { ReflectionKind } from '@/lib/types';

export default function Reflections() {
  const { couple } = useCouple();
  const all = useLive(['reflections'], reflections);
  const [filter, setFilter] = useState<ReflectionKind | null>(null);
  // Arriving from a mood on the dashboard: start writing about it straight away.
  const { mood, kind } = useLocalSearchParams<{ mood?: string; kind?: string }>();
  const asked = reflectionKinds.find((k) => k.value === kind);
  const accent = useAccent();
  const [draft, setDraft] = useState<ReflectionDraft | null>(mood ? { kind: 'emotion', body: '', mood: Number(mood) } : asked ? { kind: asked.value, body: '', mood: null } : null);
  const { act, busy } = useAction();
  const shown = (all.data ?? []).filter((r) => !filter || r.kind === filter);
  const finish = async (change: () => Promise<unknown>) => { if (await act(change)) setDraft(null); };
  return (
    <>
      <Screen title="Reflections" audience="me" loads={[all]}>
        <Section title="What’s on your mind?">
          <List>{reflectionKinds.filter((k) => couple || k.value !== 'relationship').map((k) => <Row key={k.value} title={k.label} detail={k.prompt} onPress={() => setDraft({ kind: k.value, body: '', mood: null })} />)}</List>
        </Section>
        <Section title="Looking back">
          <Chips options={[{ value: null as ReflectionKind | null, label: 'All' }, ...reflectionKinds.filter((k) => couple || k.value !== 'relationship')]} value={filter} onChange={setFilter} />
          {shown.length ? (
            <List>
              {shown.map((r) => (
                <Row key={r.id} title={r.body} detail={[reflectionKinds.find((k) => k.value === r.kind)?.label, moods.find((m) => m.value === r.mood)?.label, stampLabel(r.created_at)].filter(Boolean).join(', ')}
                  onPress={() => setDraft({ id: r.id, kind: r.kind, body: r.body, mood: r.mood })} />
              ))}
            </List>
          ) : <Empty text="No reflections here yet." />}
        </Section>
      </Screen>
      {draft ? (
        <Sheet title={reflectionKinds.find((k) => k.value === draft.kind)!.label} onClose={() => setDraft(null)}>
          <Field label={reflectionKinds.find((k) => k.value === draft.kind)!.prompt} multiline value={draft.body} onChangeText={(body) => setDraft({ ...draft, body })} maxLength={10000} style={{ minHeight: 160 }} />
          <Chips label="Your mood (optional)" options={moods.map((m) => ({ ...m, picture: <Skull mood={m.value} size={22} color={m.value === draft.mood ? '#FFFFFF' : undefined} behind={m.value === draft.mood ? accent.fill : undefined} /> }))} value={draft.mood ?? 0} onChange={(mood) => setDraft({ ...draft, mood: mood === draft.mood ? null : mood })} />
          <Button label="Save reflection" busy={busy} disabled={!draft.body.trim()} onPress={() => finish(() => saveReflection({ ...draft, body: draft.body.trim() }))} />
          {draft.id ? <Button label="Delete" kind="danger" onPress={() => confirm('Delete this reflection?', 'This can’t be undone.', 'Delete', () => void finish(() => deleteReflection(draft.id!)))} /> : null}
        </Sheet>
      ) : null}
    </>
  );
}
