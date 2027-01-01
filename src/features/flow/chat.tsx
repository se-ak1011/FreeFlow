import { useSpot } from '@/features/tour/spots';
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { View, Text } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import { FlowNote, Safety, thinking } from '@/components/ai';
import { More } from '@/components/board';
import { NoteField } from '@/components/voice';
import { Picks, Sheet } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Lock, usePremium } from '@/components/premium';
import { Button, IconButton, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { talkToFlow } from '@/features/ai/api';
import { useBusinessChoice } from '@/features/business/choice';
import { ConsultSheet } from '@/features/business/consult-sheet';
import { canChange } from '@/features/business/whose';
import { useTogether } from '@/features/home/dock';
import { noteSize, useCorner } from '@/features/notes/quick-note';
import { SnapSheet } from '@/features/snap/sheet';
import { useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import type { FlowAnswer } from '@/lib/types';
import { space } from '@/theme';
import { describe, doneWords, leadsTo, looksFor, looksOn, pageAt, spoken, type Look, type Said } from './about';
import { doStep, forget, gather, undoStep, useMemories } from './gather';
import { Octopus } from './octopus';
import { Bubble, StepRow } from './parts';
import { refsOf, stepFrom, type Step, type Target } from './steps';
import { useTalk } from './talks';
import { Failed, Talks } from './talks-list';

const size = 44;

/** Flow, on every page: at the end of the tabs, or in that corner where there are none. Not on the locked notes, so nobody wonders whether it reads along. */
export function FlowButton() {
  const colors = useColors();
  const spot = useSpot('flow');
  const styles = useStyles();
  const { accents, tabs, tabNames, lettering, textSize } = useLook();
  const { me, settings } = useCouple();
  const { business } = useBusinessChoice();
  const path = usePathname();
  const { bottom, right, onBar, typing } = useCorner();
  const own = useTogether() && path === '/home';
  const named = onBar && tabs === 'home' && tabNames;
  const premium = usePremium().flow;
  const [open, setOpen] = useState<'talk' | 'consult' | 'snap' | null>(null);
  const close = () => setOpen(null);
  // Around the business, Flow can also be its consultant.
  const consults = settings.business && business && canChange(business, me.id) && /^\/(business|tax)(\/|$)/.test(path) ? business : null;
  if (settings.style.flow?.off) return null;
  return (
    <>
      {typing || own || path === '/locked' || path === '/wallet' || path.startsWith('/games/') ? null : (
        <Animated.View entering={ZoomIn.duration(200)} exiting={ZoomOut.duration(150)} style={[styles.place, { bottom: onBar ? bottom - 7 : bottom, right: right + (noteSize - size) / 2 }]}>
          <View ref={spot} collapsable={false}><Press accessibilityRole="button" accessibilityLabel="Talk to Flow" onPress={() => { tick(); setOpen('talk'); }} style={onBar ? styles.tab : [styles.button, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }]}>
            <Octopus size={onBar ? (named ? 32 : 38) : 29} color={accents.home.strong} eyes={colors.surface} />
            {named ? <Text allowFontScaling={false} style={{ marginTop: 2, color: colors.muted, fontFamily: lettering.strong, fontSize: 11 * (lettering.bodyScale / textSize) }}>Flow</Text> : null}
          </Press></View>
          {premium ? <View pointerEvents="none" style={[styles.lock, { backgroundColor: colors.surface }]}><Lock size={10} color={colors.muted} /></View> : null}
        </Animated.View>
      )}
      {open === 'talk' ? <FlowChat path={path} onClose={close} onSnap={() => setOpen('snap')} hat={consults ? { name: consults.name, wear: () => setOpen('consult') } : undefined} /> : null}
      {open === 'snap' ? <SnapSheet here={consults?.id} onClose={close} /> : null}
      {open === 'consult' && consults ? <ConsultSheet business={consults} onClose={close} /> : null}
    </>
  );
}

/** One thing going wrong shouldn't stop the rest. */
const attempt = (run: () => Promise<Step>, step: Step) => run().catch((): Step => ({ ...step, state: 'failed' }));

const starters: Record<string, string[]> = {
  Money: ['What’s coming up to pay?', 'How are we doing this month?'], Business: ['What should I do first?', 'Who still has to pay?'], 'Tax pot': ['How much should be put aside?', 'What counts as an expense?'],
  Calendar: ['What’s on this week?', 'When are we both free?'], Us: ['Help me start a hard talk', 'What did we agree?'], Settings: ['What can this app do?', 'How do reminders work?'], Meals: ['Plan our dinners this week', 'Something easy for tonight'], Kids: ['Ideas for jobs at home', 'How does the kids’ space work?'],
};
/** Said by someone who has the app to themselves. */
const alone: Record<string, string[]> = { Us: ['Ideas for the two of us', 'Help me say something hard'], Money: ['What’s coming up to pay?', 'How am I doing this month?'], Calendar: ['What’s on this week?', 'Which evenings are free?'], Meals: ['Plan my dinners this week', 'Something easy for tonight'] };
const usual = ['What matters most today?', 'It’s all too much right now', 'What can you do?'];

export function FlowChat({ path, onClose, onSnap, hat, first, begin }: { path: string; /** What someone said already, before this opened. */ begin?: string; onClose: () => void; /** Shows Flow a photo instead of telling. */ onSnap?: () => void; /** What to begin with, from a page that is about one thing. It comes back to that whatever was said before. */ first?: string[]; /** Where there is a business to talk about. */ hat?: { name: string; wear: () => void } }) {
  const colors = useColors();
  const accent = useAccent();
  const { me, partner, relationshipId, nameOf, kind, couple, own, notes } = useCouple();
  const apart = kind === 'housemates' ? own?.id : undefined;
  const { settings, change } = useSettings();
  const [text, setText] = useState('');
  /** Something was said since this opened. */
  const [begun, setBegun] = useState(false);
  const doing = useAction();
  const memory = useMemories().data ?? [];
  const page = pageAt(path);
  const premium = usePremium().flow;
  const on = looksOn(settings);
  const talk = useTalk<Said, FlowAnswer>({
    topic: { kind: 'flow' },
    ask: async (next) => {
      const off = looksFor(settings, couple).filter((l) => !on.includes(l.value)).map((l) => l.named);
      const seen = await gather(on, me.id, settings.energy, kind === 'housemates' ? relationshipId : null);
      const about = describe(seen, {
        me: me.display_name, partner: partner?.display_name ?? null, page, off, kind, own: apart, sleep: settings.style.sleep, them: couple && on.includes('us') ? notes : null, clock: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      }, nameOf);
      return { keep: Object.fromEntries(refsOf(seen)), call: (at) => talkToFlow({ talk: at, about, turns: spoken(next) }) };
    },
    hear: async (answer, _, keep, away) => {
      const refs = new Map(Object.entries(keep as Record<string, Target>));
      const ids = { me: me.id, partner: partner && { id: partner.id, name: partner.display_name }, relationshipId, own: apart, couple };
      const steps = answer.actions.slice(0, 30).flatMap((a) => stepFrom(a, refs, ids) ?? []);
      const waits = away && steps.some((s) => s.now);
      // One after the other, so that what is asked first is there first. After a while away, things may be different, so then they wait for a tap.
      if (!away) for (const [i, step] of steps.entries()) if (step.now) steps[i] = await attempt(() => doStep(step, relationshipId), step);
      if (steps.some((s) => s.state === 'done')) success();
      return { from: 'flow', answer, steps, lost: Math.min(30, answer.actions.length) - steps.length, at: new Date().toISOString(), ...(waits && { away: true }) };
    },
  });
  const { turns, asked, busy } = talk;
  const last = turns.at(-1);
  const flow = last?.from === 'flow' ? last : null;
  const lead = flow ? leadsTo(flow.answer.open, path, settings, couple, Boolean(partner)) : null;

  const say = (words: string) => {
    if (!words.trim()) return;
    setBegun(true);
    setText('');
    void talk.say(words);
  };
  const sayFirst = useEffectEvent(() => { if (begin && !begun && !busy) say(begin); });
  useEffect(() => { if (talk.loading) return; const soon = setTimeout(() => sayFirst(), 0); return () => clearTimeout(soon); }, [talk.loading]);
  const again = async (index: number, change: (step: Step) => Promise<Step>) => {
    if (!flow) return;
    if (await doing.act(async () => {
      const next = await change(flow.steps[index]);
      await talk.change(turns.length - 1, { ...flow, steps: flow.steps.map((s, i) => (i === index ? next : s)) });
    })) success();
  };
  const look = (values: Look[]) => void change({ style: { ...settings.style, flow: { ...settings.style.flow, looks: values } } });
  const allowed = (
    <View style={{ gap: space.s }}>
      <Picks options={looksFor(settings, couple)} values={on} onChange={look} />
      <T kind="small">{`Your private space is your journal, feelings, energy and notes. ${partner?.display_name ?? (couple ? 'Your partner' : 'Nobody else')} ${partner || couple ? 'never sees' : 'sees'} what you say here. Flow can never open your locked notes.`}</T>
    </View>
  );
  const said = asked ? turns : turns.slice(0, -2);
  const before = turns.at(-2);
  const question = asked ? asked.text : before?.from === 'me' ? before.text : '';
  return (
    <Sheet sign={<Octopus size={36} color={accent.cell.mark} eyes={accent.cell.fill} />} title="Flow" onClose={onClose}>
      {said.length ? <More label="Earlier in this chat"><View style={{ gap: space.s }}>{said.map((t, i) => <Line key={i} turn={t} name={me.display_name} />)}</View></More> : null}
      {question ? <View style={{ alignSelf: 'flex-end', maxWidth: '88%' }}><Bubble text={question} /></View> : null}
      {talk.loading ? <T kind="small">Opening your chat…</T> : asked?.error ? <Failed error={asked.error} onAgain={() => say(asked.text)} /> : busy ? <T kind="small" accessibilityLiveRegion="polite">{`Flow is thinking. ${thinking} You can close this, the answer will be here.`}</T> : flow ? (
        <View style={{ gap: space.m }} accessibilityLiveRegion="polite">
          <Safety text={flow.answer.safety} />
          <T>{flow.answer.reply}</T>
          {flow.away && flow.steps.some((s) => s.now && s.state === 'open') ? <T kind="small">You were away when this came, so nothing is done yet. Tap what you still want.</T> : null}
          {flow.steps.map((s, i) => <StepRow key={i} step={s} at={flow.at} busy={doing.busy} onDo={() => void again(i, (step) => doStep(step, relationshipId))} onUndo={() => void again(i, undoStep)} />)}
          {flow.lost ? <T kind="small">{`${flow.lost === 1 ? 'One thing' : `${flow.lost} things`} couldn’t be done. Try saying it another way, or do it on the page itself.`}</T> : null}
          {lead ? <Button small kind="soft" icon="arrow-right" label={`Open ${lead.name}`} onPress={() => { onClose(); router.push(lead.href as Href, { withAnchor: true }); }} /> : null}
        </View>
      ) : (
        <T color={colors.ink}>{`Hi ${me.display_name}! Ask me anything, or tell me what to add, move or tick off. You’re on ${page}.`}</T>
      )}
      {busy || talk.loading ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {(first && !begun ? first : flow ? flow.answer.next.slice(0, 3) : [...((!partner ? alone[page] : undefined) ?? starters[page] ?? []), ...usual].slice(0, 4)).map((s) => <Button key={s} small kind="soft" label={s} onPress={() => say(s)} />)}
        </View>
      )}
      {hat && !busy ? <Button small premium kind="soft" icon="briefcase" label={`Business consultant for ${hat.name}`} onPress={() => { tick(); hat.wear(); }} /> : null}
      <NoteField label={flow ? 'Say something back' : 'What’s on your mind?'} value={text} onChangeText={setText} maxLength={2000} style={{ minHeight: 64 }} editable={!busy} />
      <Button premium={premium} label={busy ? 'Thinking…' : 'Send'} busy={busy} disabled={!text.trim() || talk.loading} onPress={() => say(text)} />
      {onSnap && !busy ? <Button small kind="plain" icon="camera" premium={premium} label="Show Flow a photo" onPress={() => { tick(); onSnap(); }} /> : null}
      <More label="What Flow can look at">{allowed}</More>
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
      <Talks talk={talk} />
    </Sheet>
  );
}

function Line({ turn, name }: { turn: Said; name: string }) {
  const colors = useColors();
  return <View><T kind="small" size={12}>{turn.from === 'me' ? name : 'Flow'}</T><T kind="small" color={colors.ink}>{turn.from === 'me' ? turn.text : turn.answer.reply}</T>{turn.from === 'flow' ? doneWords(turn.steps).map((w, i) => <T key={i} kind="small" size={12}>{w}</T>) : null}</View>;
}

const useStyles = themed((colors) => ({
  place: { position: 'absolute' },
  tab: { width: size + 12, height: 60, marginHorizontal: -6, alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', top: -3, right: -3, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  button: {
    width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
  },
}));
