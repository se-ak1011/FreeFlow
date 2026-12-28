import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { FlowNote, thinking } from '@/components/ai';
import { Bullets, Button, Card, Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { useUnsavedGuard } from '@/components/unsaved';
import { NoteField } from '@/components/voice';
import { useCouple } from '@/features/account/session';
import { crossBridge } from '@/features/ai/api';
import { useBridges } from '@/features/dashboard/data';
import { useMarkSeen } from '@/features/news/api';
import { deleteBridge, saveSide } from '@/features/us/api';
import { bridgeStage } from '@/features/us/bridge';
import { nudgeSeen } from '@/features/us/use-nudge';
import { SupportSheet } from '@/features/us/support';
import { useAction } from '@/lib/data';
import { confirm } from '@/lib/dialogs';
import type { Bridge, BridgeResult, BridgeSide, BridgeWords } from '@/lib/types';

export default function BridgeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, partnerName, audience } = useCouple();
  const query = useBridges(10_000);
  const { act, busy } = useAction();
  const markSeen = useMarkSeen();
  // Opens by itself right after writing. Later it waits for a tap, in case someone is looking along.
  const [note, setNote] = useState(false);
  const bridge = query.data?.find((b) => b.id === id);
  const finished = Boolean(bridge?.finished_at);
  useEffect(() => { if (finished) { void markSeen([id]); nudgeSeen(`${id}:read`); } }, [finished, id, markSeen]);
  if (!bridge) return <Screen title="Bridge" loads={[query]}><Empty text="This bridge is no longer here." /></Screen>;

  const stage = bridgeStage(bridge, me.id);
  const mine = bridge.bridge_sides[0] as BridgeSide | undefined;
  const cross = async () => { if (await act(() => crossBridge(id))) setNote(true); };
  return (
    <>
      <Screen title={bridge.topic} locked={stage !== 'done'} audience={stage === 'done' ? audience : `${partnerName} never sees what you write here`} loads={[query]}>
        {stage === 'write' ? <Write bridge={bridge} saved={mine} busy={busy} onCross={cross} /> : null}
        {stage === 'waiting' ? (
          <Card tint>
            <T kind="heading">Your side is in</T>
            <T>The bridge isn’t ready yet. A note on your Home tells you when it is.</T>
            <T kind="small">{partnerName} can see that you’d like to talk about “{bridge.topic}”, but not what you wrote. Flow doesn’t tell either of you what the other has done here.</T>
          </Card>
        ) : null}
        {stage === 'stuck' ? (
          <Card tint>
            <T kind="heading">This bridge isn’t finished</T>
            <T>Your side is in, but Flow couldn’t put this one together. That can happen, and not everything fits a bridge.</T>
            <T kind="small">{bridge.created_by === me.id ? `${partnerName} hasn’t been told about it.` : `${partnerName} sees only that it isn’t ready.`}</T>
            <Button label={busy ? 'Trying again…' : 'Try again'} kind="soft" busy={busy} onPress={cross} />
            {busy ? <FlowNote>{thinking}</FlowNote> : null}
          </Card>
        ) : null}
        {stage === 'done' ? <Result result={bridge.result!} side={mine} /> : null}
        {stage !== 'write' && stage !== 'done' && mine ? <MyWords side={mine} /> : null}
        <List>
          {mine?.help?.length ? <Row icon="lock" title="Just for you" onPress={() => setNote(true)} /> : null}
          <Row icon="life-buoy" title="Get help" detail="When it’s more than a disagreement" href="/us/help" />
        </List>
        <Button label="Delete this bridge" kind="danger" onPress={() => confirm('Delete this bridge?', 'It disappears for both of you.', 'Delete',
          async () => { if (await act(() => deleteBridge(id))) router.back(); })} />
      </Screen>
      {note && mine?.help?.length ? <SupportSheet bridge={id} dangers={mine.help} partnerName={partnerName} onClose={() => setNote(false)} /> : null}
    </>
  );
}

function Write({ bridge, saved, busy, onCross }: { bridge: Bridge; saved?: BridgeSide; busy: boolean; onCross: () => Promise<void> }) {
  const { me, partnerName, relationshipId } = useCouple();
  const [words, setWords] = useState<BridgeWords>({ happened: saved?.happened ?? '', feelings: saved?.feelings ?? '', needs: saved?.needs ?? '' });
  const [dirty, setDirty] = useState(false);
  const saving = useAction();
  useUnsavedGuard(dirty);
  const set = (key: keyof BridgeWords) => (text: string) => { setDirty(true); setWords((w) => ({ ...w, [key]: text })); };
  const save = async () => {
    const done = await saving.act(() => saveSide(relationshipId, bridge.id, me.id, words));
    if (done) setDirty(false);
    return done;
  };
  const send = async () => { if (await save()) await onCross(); };
  const working = busy || saving.busy;
  return (
    <>
      {bridge.created_by === me.id ? null : <T>{partnerName} would like to talk this through, and has written their side. Write yours, just as it is for you.</T>}
      <NoteField label="What happened, as you see it?" value={words.happened} onChangeText={set('happened')} maxLength={4000} hint="It doesn’t have to be fair or well put." />
      <NoteField label="How did it make you feel?" value={words.feelings} onChangeText={set('feelings')} maxLength={2000} />
      <NoteField label="What do you need?" value={words.needs} onChangeText={set('needs')} maxLength={2000} />
      <Card>
        <T kind="label">What happens with it</T>
        <Bullets items={[
          `${partnerName} never sees these words, but you do both read what Flow makes of the two sides.`,
          'If there’s something they shouldn’t know, leave it out, or say so here.',
          'Your words and both communication profiles go to Flow, which checks first that nobody is in danger.',
        ]} />
      </Card>
      <Button label={working ? 'Reading carefully…' : 'Hand in my side'} busy={working} disabled={!words.happened.trim()}
        onPress={() => confirm('Hand in your side?', 'You can’t change it afterwards.', 'Hand in', () => void send())} />
      {working ? <FlowNote>{thinking}</FlowNote> : <Button label="Save for later" kind="soft" disabled={!dirty} onPress={() => void save()} />}
    </>
  );
}

function MyWords({ side }: { side: BridgeSide }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button label="Read what I wrote" kind="plain" onPress={() => setOpen(true)} />;
  return (
    <Card>
      {([['What happened', side.happened], ['How it felt', side.feelings], ['What I need', side.needs]] as const).filter(([, text]) => text.trim()).map(([label, text]) => (
        <View key={label}><T kind="label">{label}</T><T>{text}</T></View>
      ))}
    </Card>
  );
}

function Result({ result, side }: { result: BridgeResult; side?: BridgeSide }) {
  const { me, partner, partnerName } = useCouple();
  // Both see the same page, so nobody is “you” here.
  const people = [[me.id, me.display_name], [partner?.id ?? Object.keys(result.underneath).find((p) => p !== me.id)!, partner?.display_name ?? partnerName]].sort(([a], [b]) => a.localeCompare(b));
  return (
    <>
      <Section title="What you’re each really saying">
        {people.map(([id, name]) => <Card key={id}><T kind="label">{name}</T><T>{result.underneath[id]}</T></Card>)}
      </Section>
      {result.shared.length ? <Section title="What you share"><Card tint><Bullets items={result.shared} /></Card></Section> : null}
      {result.differences.length ? (
        <Section title="Where you differ">
          {result.differences.map((d) => (
            <Card key={d.about}>
              <T kind="heading">{d.about}</T>
              {people.map(([id, name]) => <View key={id}><T kind="label">{name}</T><T>{d.views[id]}</T></View>)}
            </Card>
          ))}
        </Section>
      ) : null}
      <Section title="A gentle way in"><Card tint><T>{result.way_in}</T></Card></Section>
      {side?.say ? (
        <Section title={`So ${partnerName} can hear you`}>
          <Card>
            <T kind="small">Only you see this part.</T>
            <T selectable>{side.say.words}</T>
            <T kind="small">{side.say.why}</T>
          </Card>
        </Section>
      ) : null}
      <T kind="small">Flow can be wrong. It only knows what you both wrote, not what really happened.</T>
    </>
  );
}
