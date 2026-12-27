import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { FlowNote, Safety, thinking } from '@/components/ai';
import { More } from '@/components/board';
import { Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { thinkThrough } from '@/features/ai/api';
import { businessMoney } from '@/features/business/household';
import { useBusinessMoney, useMoney, usePots } from '@/features/dashboard/data';
import { queryClient, useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { success } from '@/lib/haptics';
import { pounds } from '@/lib/money';
import { space } from '@/theme';
import { changePlan } from './api';
import { monthRange } from './schedule';
import { leftOver, targetText } from './targets';
import { changesFrom, numbers, refFor, spoken, type Turn } from './think';

/** Talking a target through with Flow. Without an id: which of them comes first. */
export function ThinkSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { me, nameOf } = useCouple();
  const items = useMoney().data ?? [];
  const pots = usePots().data ?? [];
  const business = businessMoney(useBusinessMoney(), ...monthRange(today().slice(0, 7)));
  const pot = pots.find((p) => p.id === id);
  // Kept until the app closes, so that a wrong tap loses nothing. It goes nowhere else.
  const key = ['thinking', me.id, id ?? 'all'];
  const turns = useQuery<Turn[]>({ queryKey: key, queryFn: () => [], enabled: false, initialData: [], staleTime: Infinity, gcTime: Infinity }).data;
  const keep = (list: Turn[]) => queryClient.setQueryData<Turn[]>(key, list);
  const [text, setText] = useState('');
  const asking = useAction();
  const changing = useAction();
  const last = turns.at(-1);
  const flow = last?.from === 'flow' ? last : null;

  const say = (words: string) => asking.act(async () => {
    const next: Turn[] = words.trim() ? [...turns, { from: 'me', text: words.trim() }] : turns;
    const thought = await thinkThrough({ numbers: numbers({ items, pots, business }, nameOf, today()), about: refFor(pots, id), turns: spoken(next) });
    keep([...next, { from: 'flow', thought, changes: changesFrom(thought.suggestion, items, pots, today()) }]);
    setText('');
  });
  const accept = async () => {
    if (!flow || !await changing.act(() => changePlan(flow.changes))) return;
    success();
    keep([...turns.slice(0, -1), { ...flow, taken: true }]);
  };
  const free = leftOver(items, pots, today());
  return (
    <Sheet title={pot ? pot.title : 'What comes first?'} onClose={onClose}>
      {flow ? (
        <>
          {turns.length > 1 ? <More label="What we said before"><View style={{ gap: space.s }}>{turns.slice(0, -1).map((t, i) => <Said key={i} turn={t} />)}</View></More> : null}
          <Safety text={flow.thought.safety} />
          <View style={{ gap: space.s }} accessibilityLiveRegion="polite">
            <T>{flow.thought.reply}</T>
            {flow.thought.question ? <T kind="label" size={17}>{flow.thought.question}</T> : null}
          </View>
          {flow.changes.length ? <Suggestion turn={flow} busy={changing.busy || asking.busy} onAccept={() => void accept()} onKeep={() => void say('I’d rather keep it as it is.')} /> : null}
          {flow.taken ? <Button label="Close" kind="soft" onPress={onClose} /> : asking.busy ? null : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
              {flow.thought.answers.map((a) => <Button key={a} small kind="soft" label={a} onPress={() => void say(a)} />)}
            </View>
          )}
        </>
      ) : (
        <T>{pot ? `${pounds(pot.target ?? 0)}. ${targetText(pot, free, today())}` : `${pounds(free)} a month is left over for new things. Flow looks at all your targets and helps you put them in order.`}</T>
      )}
      <Field label={flow ? (flow.thought.question ? 'Or in your own words' : 'Say something back (optional)') : pot ? 'What do you want it for? (optional)' : 'What matters most right now? (optional)'}
        multiline value={text} onChangeText={setText} maxLength={2000} style={{ minHeight: 64 }} editable={!asking.busy} />
      <Button premium label={asking.busy ? 'Thinking…' : flow ? 'Send' : 'Think it through with Flow'} kind={flow?.taken ? 'soft' : 'solid'} busy={asking.busy} disabled={Boolean(flow) && !text.trim()} onPress={() => void say(text)} />
      <FlowNote>{asking.busy ? thinking : 'Sends your targets, what you have and owe, and your monthly totals to Flow, not your separate bills. Flow can’t move or spend money. Food for thought, not financial advice.'}</FlowNote>
      {turns.length && !asking.busy ? <Button small kind="plain" label="Start again" onPress={() => keep([])} /> : null}
    </Sheet>
  );
}

function Suggestion({ turn, busy, onAccept, onKeep }: { turn: Turn & { from: 'flow' }; busy: boolean; onAccept: () => void; onKeep: () => void }) {
  const accent = useAccent();
  const { partner } = useCouple();
  return (
    <View style={{ gap: space.s, padding: space.m, borderRadius: 20, backgroundColor: accent.soft }}>
      <T kind="label">An idea for your plan</T>
      <T>{turn.thought.suggestion!.why}</T>
      {turn.changes.map((c) => <View key={c.id}><T kind="label">{c.title}</T>{c.said.map((s) => <T key={s} kind="small">{s}</T>)}</View>)}
      {turn.taken ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="check" size={17} color={accent.strong} /><T strong color={accent.strong}>Your plan is changed</T></View>
      ) : (
        <>
          <Button label="Change our plan" busy={busy} onPress={onAccept} />
          <Button label="Keep it as it is" kind="plain" disabled={busy} onPress={onKeep} />
          <T kind="small">{`This changes the plan in the app only${partner ? `, for ${partner.display_name} too` : ''}. If you have a standing order, change it at your bank.`}</T>
        </>
      )}
    </View>
  );
}

function Said({ turn }: { turn: Turn }) {
  const colors = useColors();
  const { me } = useCouple();
  return (
    <View>
      <T kind="small" size={12}>{turn.from === 'me' ? me.display_name : 'Flow'}</T>
      <T kind="small" color={colors.ink}>{turn.from === 'me' ? turn.text : [turn.thought.reply, turn.thought.question].filter(Boolean).join(' ')}</T>
    </View>
  );
}
