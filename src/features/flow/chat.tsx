import { useQuery } from '@tanstack/react-query';
import { router, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import { FlowNote, Safety, thinking } from '@/components/ai';
import { More } from '@/components/board';
import { Field, Picks, Sheet } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { talkToFlow } from '@/features/ai/api';
import { noteSize, useCorner } from '@/features/notes/quick-note';
import { queryClient, useAction } from '@/lib/data';
import { dayLabel } from '@/lib/dates';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { describe, kindNames, leadsTo, looksFor, looksOn, offersFrom, pageAt, spoken, type Look, type Offer, type Said } from './about';
import { addOffer, gather } from './gather';
import { Octopus } from './octopus';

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
  const adding = useAction();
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
      const about = describe(await gather(on, me.id, settings.energy), {
        me: me.display_name, partner: partner?.display_name ?? null, page, off, clock: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      }, nameOf);
      const answer = await talkToFlow({ about, turns: spoken(next) });
      keep([...next, { from: 'flow', answer, offers: offersFrom(answer.offers, Boolean(partner)), added: [] }]);
    })) setText('');
    setAsked('');
  };
  const add = async (index: number) => {
    if (!flow || !await adding.act(() => addOffer(flow.offers[index], { me: me.id, partner: partner?.id ?? null, relationshipId }))) return;
    success();
    keep([...turns.slice(0, -1), { ...flow, added: [...flow.added, index] }]);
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
          {flow.offers.map((o, i) => <OfferRow key={i} offer={o} partner={partner?.display_name} added={flow.added.includes(i)} busy={adding.busy} onAdd={() => void add(i)} />)}
          {lead ? <Button small kind="soft" icon="arrow-right" label={`Open ${lead.name}`} onPress={() => { onClose(); router.push(lead.href as Href, { withAnchor: true }); }} /> : null}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <Octopus size={52} color={accent.strong} eyes={colors.surface} />
          <View style={{ flex: 1 }}><T color={colors.ink}>{`Hi ${me.display_name}! Ask me anything about the app or what’s in it. You’re on ${page}.`}</T></View>
        </View>
      )}
      {asking.busy ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {(flow ? flow.answer.next.slice(0, 3) : [...(starters[page] ?? []), ...usual].slice(0, 4)).map((s) => <Button key={s} small kind="soft" label={s} onPress={() => void say(s)} />)}
        </View>
      )}
      <Field label={flow ? 'Say something back' : 'What’s on your mind?'} multiline value={asking.busy ? '' : text} onChangeText={setText} maxLength={2000} style={{ minHeight: 64 }} editable={!asking.busy} />
      <Button label={asking.busy ? 'Thinking…' : 'Send'} busy={asking.busy} disabled={!text.trim()} onPress={() => void say(text)} />
      {turns.length ? <More label="What Flow can look at">{allowed}</More> : <View style={{ gap: space.s }}><T kind="label">What Flow can look at</T>{allowed}</View>}
      <FlowNote>When you send something, Flow gets your words and what you allow above, from this app only.</FlowNote>
      {turns.length && !asking.busy ? <Button small kind="plain" label="Start again" onPress={() => keep([])} /> : null}
    </Sheet>
  );
}

function OfferRow({ offer, partner, added, busy, onAdd }: { offer: Offer; partner?: string; added: boolean; busy: boolean; onAdd: () => void }) {
  const accent = useAccent();
  const { kind, title, day, time, who } = offer;
  const when = day ? dayLabel(day).replace(/^To/, 'to') : '';
  const detail = [kindNames[kind], when && `${kind === 'task' ? 'by ' : ''}${when}`, time, who && `for ${who === 'reader' ? 'you' : partner}`].filter(Boolean).join(', ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, padding: space.m, borderRadius: 18, backgroundColor: accent.soft }}>
      <View style={{ flex: 1 }}><T kind="label">{title}</T><T kind="small">{detail}</T></View>
      {added ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="check" size={16} color={accent.strong} /><T kind="small" strong color={accent.strong}>Added</T></View>
        : <Button small icon="plus" label="Add" name={`Add ${title}`} disabled={busy} onPress={onAdd} />}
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
  return <View><T kind="small" size={12}>{turn.from === 'me' ? name : 'Flow'}</T><T kind="small" color={colors.ink}>{turn.from === 'me' ? turn.text : turn.answer.reply}</T></View>;
}

const useStyles = themed((colors) => ({
  place: { position: 'absolute' },
  button: {
    width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(35, 26, 94, 0.35)',
  },
}));
