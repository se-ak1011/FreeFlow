import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Field, Segments } from '@/components/forms';
import { More } from '@/components/board';
import { Button, Card, List, Row, Screen, Section, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useQuickTodo } from '@/features/add/quick';
import { useAsk } from '@/features/clock/allowed';
import { startTimer, useNow } from '@/features/clock/store';
import { useSuggestions } from '@/features/dashboard/data';
import { AskTalkSheet } from '@/features/us/ask-talk';
import { DraftCard, PrepareSheet, useHasFlow, usePrepare } from '@/features/us/prepare';
import { ideaStage, ideaStatus, isLive } from '@/features/us/ideas';
import { SuggestionSheet, SuggestSheet } from '@/features/us/suggestions';
import { inWords, noWords, phrases, sharp, stepOf, turn, type Step, type Words } from '@/features/us/talk';
import { success, tick } from '@/lib/haptics';
import { storage } from '@/lib/storage';
import type { Draft, Suggestion } from '@/lib/types';
import { space } from '@/theme';

type Part = 'before' | 'during' | 'after';

/** Asking for a time to talk, and help with it: finding the words, taking turns and what comes of it. */
export default function Talk() {
  const { me, partner, partnerName } = useCouple();
  const all = useSuggestions(20_000);
  const [part, setPart] = useState<Part>('before');
  const flow = useHasFlow();
  const talk = usePrepare();
  // Straight to talking it through, from where someone asks for a time.
  const { flow: begin } = useLocalSearchParams<{ flow?: string }>();
  const [doing, setDoing] = useState<'flow' | 'ask' | Draft | null>(begin && flow ? 'flow' : null);
  const [came, setCame] = useState(begin);
  if (came !== begin) { setCame(begin); if (begin && flow) setDoing('flow'); }
  const close = () => { setDoing(null); if (begin) router.setParams({ flow: undefined }); };
  const [open, setOpen] = useState<Suggestion | null>(null);
  if (!partner) return <Redirect href="/us/bridges" />;
  const talks = (all.data ?? []).filter((s) => s.talk && isLive(ideaStage(s, me.id)));
  return (
    <>
      <Screen title="A time to talk" loads={[all]}>
        {talks.length ? <List>{talks.map((s) => <Row key={s.id} title={s.title} detail={ideaStatus(s, me.id, partnerName)} onPress={() => setOpen(s)} />)}</List> : null}
        <Button icon="message-circle" kind={talks.length ? 'soft' : 'solid'} label="Ask for a time to talk" onPress={() => setDoing('ask')} />
        <Segments name="Help with it" options={[{ value: 'before', label: 'Before' }, { value: 'during', label: 'During' }, { value: 'after', label: 'After' }]} value={part} onChange={setPart} />
        {part === 'before' ? <Before draft={flow ? talk.draft : null} onFlow={flow ? () => setDoing('flow') : undefined} /> : part === 'during' ? <During draft={flow ? talk.draft : null} /> : <After />}
      </Screen>
      {doing === 'flow' ? <PrepareSheet talk={talk} onAsk={talks.length ? undefined : (draft) => setDoing(draft)} onClose={close} />
        : doing ? <AskTalkSheet start={doing === 'ask' ? undefined : doing} onPrepare={() => setDoing('flow')} onClose={close} /> : null}
      {open ? <SuggestionSheet suggestion={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

const file = 'talk-words';
function Before({ draft, onFlow }: { draft: Draft | null; onFlow?: () => void }) {
  const accent = useAccent();
  const { partnerName, me } = useCouple();
  const [words, setWords] = useState<Words | null>(null);
  const key = `${file}-${me.id}`;
  useEffect(() => { void (async () => { try { setWords({ ...noWords, ...JSON.parse(await storage.getItem(key) ?? '{}') as Partial<Words> }); } catch { setWords(noWords); } })(); }, [key]);
  // Kept once they stop typing.
  useEffect(() => { if (!words) return; const timer = setTimeout(() => void (async () => { try { await storage.setItem(key, JSON.stringify(words)); } catch { /* Then it is only here until they leave. */ } })(), 600); return () => clearTimeout(timer); }, [words, key]);
  if (!words) return null;
  const [said, hard] = [inWords(words), sharp(words)];
  const field = (name: keyof Words, label: string, placeholder: string) => <Field label={label} placeholder={placeholder} value={words[name]} onChangeText={(v) => setWords((w) => ({ ...(w ?? noWords), [name]: v }))} maxLength={300} multiline style={{ minHeight: 60 }} />;
  const own = (
    <>
      <T kind="small">{`Only on this phone. ${partnerName} doesn’t see it.`}</T>
      {field('what', 'What happens? Only what a camera would see', 'the dishes are left for me')}
      {field('feel', 'How do you feel then?', 'tired and a bit alone')}
      {field('help', 'What would help?', 'doing them together after dinner')}
      {said ? <Card tint><T kind="small" strong color={accent.strong}>You could say</T><T size={18}>{said}</T></Card> : null}
      {hard ? <T kind="small">{`“${hard}” often makes someone defend themselves. One moment that you remember is easier to hear.`}</T> : null}
    </>
  );
  return (
    <Section title="Find your words">
      {onFlow ? (
        <>
          {draft ? <DraftCard draft={draft} /> : <T>{`Let it all out first. Flow helps you find what matters most and how to say it, and ${partnerName} never sees it.`}</T>}
          <Button kind={draft ? 'soft' : 'solid'} icon="edit-3" label={draft ? 'Go on with Flow' : 'Talk it through with Flow'} onPress={onFlow} />
          <More label="Or write it yourself">{own}</More>
        </>
      ) : own}
      <T kind="small">{`You can read it out loud, or show it. If talking to ${partnerName} doesn’t feel safe, you don’t have to do this.`}</T>
      <Button small kind="plain" icon="life-buoy" label="Get help" onPress={() => router.push('/us/help')} />
    </Section>
  );
}

const clockText = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function During({ draft }: { draft: Draft | null }) {
  const { me, partnerName } = useCouple();
  const [step, setStep] = useState<Step>(0);
  const [ends, setEnds] = useState<number | null>(null);
  const [resting, setResting] = useState(false);
  const now = useNow(ends !== null);
  const ask = useAsk();
  const { title, text, length } = stepOf(step, me.display_name, partnerName);
  const left = ends === null ? length : Math.max(0, ends - now);
  const go = (to: Step) => { tick(); setStep(to); setEnds(Date.now() + stepOf(to, me.display_name, partnerName).length); };
  const rest = () => { success(); setEnds(null); setResting(true); void startTimer(turn.rest, 'Back to our talk').then(() => ask('timer')); };
  return (
    <>
      <Section title="Take turns">
        <T kind="small">Put one phone between you. Both get the same time.</T>
        <Card tint>
          <View accessible accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: space.xs }}>
            <T kind="heading" size={24}>{title}</T>
            <T style={{ textAlign: 'center' }}>{text}</T>
          </View>
          <T testID="left" size={44} style={{ textAlign: 'center', lineHeight: 56, fontVariant: ['tabular-nums'] }}>{clockText(left)}</T>
          {ends === null ? <Button icon="play" label="Start" onPress={() => { setResting(false); go(step); }} /> : <Button icon="corner-down-right" kind={left ? 'soft' : 'solid'} label={step === 3 ? 'Start again' : 'Next'} onPress={() => go(((step + 1) % 4) as Step)} />}
          {ends !== null && !left ? <T kind="small" style={{ textAlign: 'center' }}>Time’s up, whenever you’re ready.</T> : null}
        </Card>
        <Button kind="soft" icon="coffee" label="We need a break" disabled={resting} onPress={rest} />
        <T kind="small">{resting ? 'Twenty minutes, and then it rings. Do something quiet, each on your own if you like. A break isn’t giving up.' : 'Too much? Twenty minutes apart, and the clock says when to come back.'}</T>
      </Section>
      {draft ? <Section title="Your words"><DraftCard draft={draft} /></Section> : null}
      <Section title="When you’re stuck">{phrases.map((p) => <T key={p} style={{ paddingVertical: 3 }}>{p}</T>)}</Section>
    </>
  );
}

function After() {
  const { partnerName } = useCouple();
  const add = useQuickTodo();
  const [title, setTitle] = useState('');
  const [added, setAdded] = useState<string[]>([]);
  const [nice, setNice] = useState(false);
  const save = async () => { if (await add(title.trim())) { success(); setAdded([...added, title.trim()]); setTitle(''); } };
  return (
    <>
      <Section title="One small thing to try">
        <T kind="small">Not everything. One thing for this week is enough, and sometimes there is nothing to do but having listened.</T>
        {added.map((a) => <T key={a}>{`Added: ${a}`}</T>)}
        <Field label="What will you try?" placeholder="Dishes together on weekdays" value={title} onChangeText={setTitle} maxLength={200} />
        <Button icon="plus" kind="soft" label="Add it to your to-dos" disabled={!title.trim()} onPress={() => void save()} />
      </Section>
      <Section title="Something kind">
        <T>{`That took courage from both of you. Thank ${partnerName} for one thing they said, and do something easy next.`}</T>
        <Button kind="soft" icon="heart" label="Suggest something nice" onPress={() => setNice(true)} />
      </Section>
      <Section title="Not there yet?">
        <T kind="small">That’s normal. You can choose another time, or each write your side first and let Flow help you meet in the middle.</T>
        <Button kind="soft" icon="git-merge" label="Build a bridge" onPress={() => router.push('/us/bridges')} />
      </Section>
      {nice ? <SuggestSheet onClose={() => setNice(false)} /> : null}
    </>
  );
}
