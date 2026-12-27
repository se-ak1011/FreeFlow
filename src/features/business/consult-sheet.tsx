import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { FlowNote, Safety } from '@/components/ai';
import { More } from '@/components/board';
import { Picks, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { NoteField } from '@/components/voice';
import { useCouple, useSettings } from '@/features/account/session';
import { consult } from '@/features/ai/api';
import { doStep, undoStep } from '@/features/flow/gather';
import { Octopus } from '@/features/flow/octopus';
import { Bubble, StepRow } from '@/features/flow/parts';
import { refsOf, stepFrom } from '@/features/flow/steps';
import { queryClient, useAction } from '@/lib/data';
import { success } from '@/lib/haptics';
import type { Business, PlanPart } from '@/lib/types';
import { space } from '@/theme';
import { deletePage, savePage } from './api';
import { describeBusiness, keepsFrom, partName, partOf, picturesOf, planParts, spokenTo, todoAction, uses, usesOf, type ConsultTurn, type Keep } from './consult';
import { Sources } from './sources';

/** What to start with: the first part of the plan that is still empty, and what people come for. */
function startersFor(business: Business, part: PlanPart | null) {
  const next = part ?? planParts.find((p) => !partOf(business, p.value))?.value;
  const name = next && partName(next).toLowerCase();
  return [
    ...(next ? [partOf(business, next) ? `Make “${name}” better` : `Help me with “${name}”`] : []),
    'Who else does this near us?', 'What would you do first?', 'Be honest: what’s the weak spot?',
  ];
}

/** Flow as the consultant of one business. `part`: opened to work on that part of the plan. */
export function ConsultSheet({ business, part = null, research, onClose }: { business: Business; part?: PlanPart | null; /** Opened to find something out. */ research?: boolean; onClose: () => void }) {
  const colors = useColors();
  const accent = useAccent();
  const { me, relationshipId } = useCouple();
  const { settings, change } = useSettings();
  // Kept until the app closes, and nowhere else.
  const key = ['consult', me.id, business.id];
  const turns = useQuery<ConsultTurn[]>({ queryKey: key, queryFn: () => [], enabled: false, initialData: [], staleTime: Infinity, gcTime: Infinity }).data;
  const keep = (list: ConsultTurn[]) => queryClient.setQueryData<ConsultTurn[]>(key, list);
  const [text, setText] = useState('');
  /** What was just said, while Flow thinks. */
  const [asked, setAsked] = useState('');
  const asking = useAction();
  const doing = useAction();
  const may = usesOf(settings.style.flow?.consult);
  const last = turns.at(-1);
  const flow = last?.from === 'flow' ? last : null;

  const say = async (words: string) => {
    if (!words.trim()) return;
    setAsked(words.trim());
    const next: ConsultTurn[] = [...turns, { from: 'me', text: words.trim() }];
    if (await asking.act(async () => {
      const said = await consult({ about: describeBusiness(business, may, part), photos: may.includes('photos') ? picturesOf(business) : [], web: may.includes('web'), turns: spokenTo(next) });
      const refs = refsOf({ business: { businesses: [business], me: me.id } });
      keep([...next, { from: 'flow', said, keep: keepsFrom(said, turns, business), steps: said.todos.slice(0, 4).flatMap((t) => stepFrom(todoAction(t), refs, { me: me.id, partner: null, relationshipId }) ?? []) }]);
    })) setText('');
    setAsked('');
  };
  const again = async (update: () => Promise<Partial<Extract<ConsultTurn, { from: 'flow' }>>>) => {
    if (!flow) return;
    let next = {};
    if (!await doing.act(async () => { next = await update(); })) return;
    success();
    keep([...turns.slice(0, -1), { ...flow, ...next }]);
  };
  const put = <I,>(list: I[], index: number, item: I) => list.map((old, i) => (i === index ? item : old));
  const store = (index: number) => void again(async () => {
    const item = flow!.keep[index];
    const old = item.page.part ? partOf(business, item.page.part) : undefined;
    const made = await savePage(item.page);
    return { keep: put(flow!.keep, index, { ...item, state: 'done', made, before: old ? { ...item.page, body: old.body, sources: old.sources } : null }) };
  });
  const takeBack = (index: number) => void again(async () => {
    const item = flow!.keep[index];
    await (item.before ? savePage({ ...item.before, id: item.made }) : deletePage(item.made!));
    return { keep: put(flow!.keep, index, { ...item, state: 'open', made: undefined, before: null }) };
  });

  const allowed = <Picks options={uses} values={may} onChange={(consultMay) => void change({ style: { ...settings.style, flow: { ...settings.style.flow, consult: consultMay } } })} />;
  const said = asking.busy ? turns : turns.slice(0, -2);
  const before = turns.at(-2);
  const question = asking.busy ? asked : before?.from === 'me' ? before.text : '';
  return (
    <Sheet title="Business consultant" onClose={onClose}>
      {said.length ? <More label="Earlier"><View style={{ gap: space.s }}>{said.map((t, i) => (
        <View key={i}><T kind="small" size={12}>{t.from === 'me' ? me.display_name : 'Flow'}</T><T kind="small" color={colors.ink}>{t.from === 'me' ? t.text : [t.said.reply, t.said.question].filter(Boolean).join(' ')}</T>{t.from === 'flow' ? <Sources list={t.said.sources} /> : null}</View>
      ))}</View></More> : null}
      {question ? <View style={{ alignSelf: 'flex-end', maxWidth: '88%' }}><Bubble text={question} /></View> : null}
      {asking.busy ? <T kind="small" accessibilityLiveRegion="polite">{may.includes('web') ? 'Flow is on it. Looking things up can take a minute or two.' : 'Flow is thinking. This usually takes up to a minute.'}</T> : flow ? (
        <View style={{ gap: space.m }} accessibilityLiveRegion="polite">
          <Safety text={flow.said.safety} />
          <T>{flow.said.reply}</T>
          <Sources list={flow.said.sources} />
          {flow.keep.map((k, i) => <KeepCard key={i} item={k} there={Boolean(k.page.part && partOf(business, k.page.part))} busy={doing.busy} onKeep={() => store(i)} onUndo={() => takeBack(i)} />)}
          {flow.steps.map((s, i) => <StepRow key={i} step={s} busy={doing.busy} onDo={() => void again(async () => ({ steps: put(flow.steps, i, await doStep(s, relationshipId)) }))} onUndo={() => void again(async () => ({ steps: put(flow.steps, i, await undoStep(s)) }))} />)}
          {flow.said.question ? <T kind="label" size={17}>{flow.said.question}</T> : null}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <Octopus size={52} color={accent.strong} eyes={colors.surface} />
          <View style={{ flex: 1 }}><T color={colors.ink}>{research ? `What would you like to know for ${business.name}? Prices, suppliers, who else does it, rules, markets…` : part ? `Let’s work on “${partName(part).toLowerCase()}” for ${business.name}, one question at a time.` : `Business hat on! I’ve got ${business.name} in front of me. We can plan it bit by bit, or I can look something up.`}</T></View>
        </View>
      )}
      {asking.busy ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {(flow ? flow.said.answers.slice(0, 4) : research ? ['Who else does this near us?', 'What do others charge?', 'Which rules apply to us?'] : startersFor(business, part)).map((s) => <Button key={s} small kind="soft" label={s} onPress={() => void say(s)} />)}
        </View>
      )}
      <NoteField label={flow ? 'Say something back' : research ? 'What should I look up?' : 'What’s on your mind?'} value={asking.busy ? '' : text} onChangeText={setText} maxLength={4000} style={{ minHeight: 64 }} editable={!asking.busy} />
      <Button premium label={asking.busy ? 'Thinking…' : 'Send'} busy={asking.busy} disabled={!text.trim()} onPress={() => void say(text)} />
      {turns.length ? <More label="What Flow can use">{allowed}</More> : <View style={{ gap: space.s }}><T kind="label">What Flow can use</T>{allowed}</View>}
      <FlowNote>{`When you send something, Flow gets your words and everything on the page of ${business.name}, with what you allow above. For photos that is the logo and the newest six, never receipts. When it searches the internet, it’s told to leave names and amounts out. General information, not legal, tax or financial advice.`}</FlowNote>
      {turns.length && !asking.busy ? <Button small kind="plain" label="Start again" onPress={() => keep([])} /> : null}
    </Sheet>
  );
}

/** Something Flow wrote for the plan, or found out. It is only kept after a tap. */
function KeepCard({ item, there, busy, onKeep, onUndo }: { item: Keep; /** That part has something in it already. */ there: boolean; busy: boolean; onKeep: () => void; onUndo: () => void }) {
  const accent = useAccent();
  const colors = useColors();
  const { page, state } = item;
  const name = page.title || partName(page.part);
  return (
    <View style={{ gap: space.s, padding: space.m, borderRadius: 18, backgroundColor: accent.soft }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name={page.part ? 'map' : 'search'} size={15} color={accent.strong} /><T kind="label" style={{ flex: 1 }}>{name}</T></View>
      <T kind="small" color={colors.ink}>{page.body}</T>
      {state === 'done' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="check" size={16} color={accent.strong} /><T kind="small" strong color={accent.strong} style={{ flex: 1 }}>{page.part ? 'In your plan' : 'Kept with your research'}</T>
          <Button small kind="plain" label="Undo" name={`Undo ${name}`} disabled={busy} onPress={onUndo} />
        </View>
      ) : <Button small label={page.part ? (there ? 'Replace it in the plan' : 'Put it in the plan') : 'Keep this'} name={`Keep ${name}`} disabled={busy} onPress={onKeep} />}
    </View>
  );
}
