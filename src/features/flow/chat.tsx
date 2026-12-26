import { useQuery } from '@tanstack/react-query';
import { router, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import { FlowNote, Safety, thinking } from '@/components/ai';
import { More } from '@/components/board';
import { NoteField } from '@/components/voice';
import { Picks, Sheet } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, IconButton, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { talkToFlow } from '@/features/ai/api';
import { noteSize, useCorner } from '@/features/notes/quick-note';
import { queryClient, useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { describe, doneWords, leadsTo, looksFor, looksOn, pageAt, spoken, type Look, type Said } from './about';
import { canUndo, doStep, forget, gather, undoStep, useMemories } from './gather';
import { Octopus } from './octopus';
import { refsOf, stepFrom, type Step } from './steps';

const size = 44;

/** Flow, on every page: right above the +, or in its place where there is none. Not on the locked notes, so nobody wonders whether it reads along. */
export function FlowButton() {
  const styles = useStyles();
  const { tones } = useLook();
  const { settings } = useCouple();
  const path = usePathname();
  const { bottom, right, typing, hidden } = useCorner();
  const [open, setOpen] = useState(false);
  if (settings.style.flow?.off) return null;
  return (
    <>
      {typing || path === '/locked' ? null : (
        <Animated.View entering={ZoomIn.duration(200)} exiting={ZoomOut.duration(150)} style={[styles.place, { bottom: bottom + (hidden ? 0 : noteSize + 10), right: right + (noteSize - size) / 2 }]}>
          <Press accessibilityRole="button" accessibilityLabel="Talk to Flow" onPress={() => { tick(); setOpen(true); }} style={[styles.button, tones.indigo.solid]}>
            <Octopus size={29} color="#FFFFFF" eyes="#2A1D63" />
          </Press>
        </Animated.View>
      )}
      {open ? <FlowChat path={path} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** One thing going wrong shouldn't stop the rest. */
const attempt = (run: () => Promise<Step>, step: Step) => run().catch((): Step => ({ ...step, state: 'failed' }));

const starters: Record<string, string[]> = {
  Money: ['What’s coming up to pay?', 'How are we doing this month?'], Business: ['What should I do first?', 'Who still has to pay?'], 'Tax pot': ['How much should be put aside?', 'What counts as an expense?'],
  Calendar: ['What’s on this week?', 'When are we both free?'], Us: ['Help me start a hard talk', 'What did we agree?'], Settings: ['What can this app do?', 'How do reminders work?'], Kids: ['Ideas for jobs at home', 'How does the kids’ space work?'],
};
const usual = ['What matters most today?', 'It’s all too much right now', 'What can you do?'];

function FlowChat({ path, onClose }: { path: string; onClose: () => void }) {
  const colors = useColors();
  const accent = useAccent();
  const { me, partner, relationshipId, nameOf } = useCouple();
  const { settings, change } = useSettings();
  // Kept until the app closes, and nowhere else.
  const key = ['flow-chat', me.id];
  const turns = useQuery<Said[]>({ queryKey: key, queryFn: () => [], enabled: false, initialData: [], staleTime: Infinity, gcTime: Infinity }).data;
  const keep = (list: Said[]) => queryClient.setQueryData<Said[]>(key, list);
  const [text, setText] = useState('');
  /** What was just said, while Flow thinks. */
  const [asked, setAsked] = useState('');
  const asking = useAction();
  const doing = useAction();
  const memory = useMemories().data ?? [];
  const page = pageAt(path);
  const on = looksOn(settings);
  const last = turns.at(-1);
  const flow = last?.from === 'flow' ? last : null;
  const lead = flow ? leadsTo(flow.answer.open, path, settings) : null;

  const say = async (words: string) => {
    if (!words.trim()) return;
    setAsked(words.trim());
    const next: Said[] = [...turns, { from: 'me', text: words.trim() }];
    if (await asking.act(async () => {
      const off = looksFor(settings).filter((l) => !on.includes(l.value)).map((l) => l.named);
      const seen = await gather(on, me.id, settings.energy);
      const about = describe(seen, {
        me: me.display_name, partner: partner?.display_name ?? null, page, off, clock: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      }, nameOf);
      const answer = await talkToFlow({ about, turns: spoken(next) });
      const refs = refsOf(seen);
      const ids = { me: me.id, partner: partner && { id: partner.id, name: partner.display_name }, relationshipId };
      const steps = answer.actions.slice(0, 12).flatMap((a) => stepFrom(a, refs, ids) ?? []);
      // One after the other, so that what is asked first is there first.
      for (const [i, step] of steps.entries()) if (step.now) steps[i] = await attempt(() => doStep(step, relationshipId), step);
      keep([...next, { from: 'flow', answer, steps, lost: Math.min(12, answer.actions.length) - steps.length }]);
      if (steps.some((s) => s.state === 'done')) success();
    })) setText('');
    setAsked('');
  };
  const again = async (index: number, change: (step: Step) => Promise<Step>) => {
    if (!flow) return;
    let next = flow.steps[index];
    if (!await doing.act(async () => { next = await change(next); })) return;
    success();
    keep([...turns.slice(0, -1), { ...flow, steps: flow.steps.map((s, i) => (i === index ? next : s)) }]);
  };
  const look = (values: Look[]) => void change({ style: { ...settings.style, flow: { ...settings.style.flow, looks: values } } });
  const allowed = (
    <View style={{ gap: space.s }}>
      <Picks options={looksFor(settings)} values={on} onChange={look} />
      <T kind="small">{`Your private space is your journal, feelings, energy and notes. ${partner?.display_name ?? 'Your partner'} never sees what you say here. Flow can never open your locked notes.`}</T>
    </View>
  );
  const said = asking.busy ? turns : turns.slice(0, -2);
  const question = asking.busy ? asked : turns.at(-2)?.from === 'me' ? (turns.at(-2) as { text: string }).text : '';
  return (
    <Sheet title="Flow" onClose={onClose}>
      {said.length ? <More label="Earlier"><View style={{ gap: space.s }}>{said.map((t, i) => <Line key={i} turn={t} name={me.display_name} />)}</View></More> : null}
      {question ? <View style={{ alignSelf: 'flex-end', maxWidth: '88%' }}><Bubble text={question} /></View> : null}
      {asking.busy ? <T kind="small" accessibilityLiveRegion="polite">{`Flow is thinking. ${thinking}`}</T> : flow ? (
        <View style={{ gap: space.m }} accessibilityLiveRegion="polite">
          <Safety text={flow.answer.safety} />
          <T>{flow.answer.reply}</T>
          {flow.steps.map((s, i) => <StepRow key={i} step={s} busy={doing.busy} onDo={() => void again(i, (step) => doStep(step, relationshipId))} onUndo={() => void again(i, undoStep)} />)}
          {flow.lost ? <T kind="small">{`${flow.lost === 1 ? 'One thing' : `${flow.lost} things`} couldn’t be done. Try saying it another way, or do it on the page itself.`}</T> : null}
          {lead ? <Button small kind="soft" icon="arrow-right" label={`Open ${lead.name}`} onPress={() => { onClose(); router.push(lead.href as Href, { withAnchor: true }); }} /> : null}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <Octopus size={52} color={accent.strong} eyes={colors.surface} />
          <View style={{ flex: 1 }}><T color={colors.ink}>{`Hi ${me.display_name}! Ask me anything, or tell me what to add, move or tick off. You’re on ${page}.`}</T></View>
        </View>
      )}
      {asking.busy ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {(flow ? flow.answer.next.slice(0, 3) : [...(starters[page] ?? []), ...usual].slice(0, 4)).map((s) => <Button key={s} small kind="soft" label={s} onPress={() => void say(s)} />)}
        </View>
      )}
      <NoteField label={flow ? 'Say something back' : 'What’s on your mind?'} value={asking.busy ? '' : text} onChangeText={setText} maxLength={2000} style={{ minHeight: 64 }} editable={!asking.busy} />
      <Button label={asking.busy ? 'Thinking…' : 'Send'} busy={asking.busy} disabled={!text.trim()} onPress={() => void say(text)} />
      {turns.length ? <More label="What Flow can look at">{allowed}</More> : <View style={{ gap: space.s }}><T kind="label">What Flow can look at</T>{allowed}</View>}
      {memory.length ? (
        <More label={`What Flow remembers (${memory.length})`}>
          <View>
            {memory.map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
                <T kind="small" color={colors.ink} style={{ flex: 1 }}>{m.body}</T>
                <IconButton name="x" label={`Forget: ${m.body}`} color={colors.muted} onPress={() => { if (!doing.busy) void doing.act(() => forget(m.id)); }} />
              </View>
            ))}
            <T kind="small">Only you can see this. Say “remember that…” to add something.</T>
          </View>
        </More>
      ) : null}
      <FlowNote>When you send something, Flow gets your words, what you allow and what it remembers, from this app only. It does what you ask for, and you can undo it.</FlowNote>
      {turns.length && !asking.busy ? <Button small kind="plain" label="Start again" onPress={() => keep([])} /> : null}
    </Sheet>
  );
}

const verbs = { add: 'Add', change: 'Change', done: 'Tick off', remove: 'Delete' } as const;
const icons = { add: 'plus', change: 'edit-2', done: 'check', remove: 'trash-2' } as const;
const past = { add: 'Added', change: 'Changed', done: 'Ticked off', remove: 'Deleted' } as const;

/** Something Flow did, with a way back, or something it offers. */
function StepRow({ step, busy, onDo, onUndo }: { step: Step; busy: boolean; onDo: () => void; onUndo: () => void }) {
  const accent = useAccent();
  const colors = useColors();
  const { does, kind, title, detail, state } = step;
  const verb = does === 'add' && kind === 'memory' ? 'Remember' : verbs[does];
  const done = state === 'done';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, padding: space.m, borderRadius: 18, backgroundColor: accent.soft }}>
      <View style={{ flex: 1, gap: 2 }}>
        {done ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="check" size={14} color={accent.strong} /><T kind="small" size={12.5} strong color={accent.strong}>{does === 'add' && kind === 'memory' ? 'Remembered' : past[does]}</T></View> : null}
        <T kind="label">{title}</T>
        <T kind="small">{detail}</T>
        {state === 'failed' ? <T kind="small" color={colors.danger}>That didn’t work.</T> : null}
      </View>
      {!done ? <Button small icon={icons[does]} label={state === 'failed' ? 'Try again' : verb} name={`${verb} ${title}`} disabled={busy} onPress={onDo} />
        : canUndo(step) ? <Button small kind="plain" label="Undo" name={`Undo ${title}`} disabled={busy} onPress={onUndo} /> : null}
    </View>
  );
}

function Bubble({ text }: { text: string }) {
  const accent = useAccent();
  const colors = useColors();
  return <View style={{ paddingHorizontal: space.m, paddingVertical: space.s, borderRadius: 18, backgroundColor: accent.soft }}><T kind="small" color={colors.ink}>{text}</T></View>;
}

function Line({ turn, name }: { turn: Said; name: string }) {
  const colors = useColors();
  return <View><T kind="small" size={12}>{turn.from === 'me' ? name : 'Flow'}</T><T kind="small" color={colors.ink}>{turn.from === 'me' ? turn.text : turn.answer.reply}</T>{turn.from === 'flow' ? doneWords(turn.steps).map((w, i) => <T key={i} kind="small" size={12}>{w}</T>) : null}</View>;
}

const useStyles = themed((colors) => ({
  place: { position: 'absolute' },
  button: {
    width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(35, 26, 94, 0.35)',
  },
}));
