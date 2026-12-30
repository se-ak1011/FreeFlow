import { useState } from 'react';
import { View } from 'react-native';
import { FlowNote, Safety, thinking } from '@/components/ai';
import { More } from '@/components/board';
import { Sheet } from '@/components/forms';
import { Button, Card, Icon, T, useAccent } from '@/components/ui';
import { NoteField } from '@/components/voice';
import { useCouple, useSettings } from '@/features/account/session';
import { prepareTalk } from '@/features/ai/api';
import { useSuggestions } from '@/features/dashboard/data';
import { Bubble } from '@/features/flow/parts';
import { useTalk } from '@/features/flow/talks';
import { Failed, Talks } from '@/features/flow/talks-list';
import { tick } from '@/lib/haptics';
import type { Draft, Prepared } from '@/lib/types';
import { space } from '@/theme';
import { arrangedText, lastDraft, preparedText, type PrepTurn } from './talk';

const starts = ['I just wasn’t heard', 'I don’t know how to begin', 'I’m scared of the reaction'];

/** Getting ready for a hard talk with Flow. The partner never sees it. */
export function usePrepare() {
  const { me, partnerName } = useCouple();
  const all = useSuggestions().data;
  const talk = useTalk<PrepTurn, Prepared>({
    topic: { kind: 'prepare' }, ready: Boolean(all),
    ask: async (next) => ({ call: (at) => prepareTalk({ talk: at, arranged: arrangedText(all ?? [], me.id, partnerName), turns: preparedText(next) }) }),
    hear: (said) => ({ from: 'flow', said }),
  });
  return { ...talk, draft: lastDraft(talk.turns) };
}
/** Whether someone wants Flow at all. */
export const useHasFlow = () => !useSettings().settings.style.flow?.off;

export function PrepareSheet({ talk, onAsk, onClose }: { talk: ReturnType<typeof usePrepare>; /** Asks for a time, with what Flow came up with. Without it there is a time already. */ onAsk?: (draft: Draft) => void; onClose: () => void }) {
  const { me, partnerName } = useCouple();
  const accent = useAccent();
  const [text, setText] = useState('');
  const { turns, asked, busy, draft } = talk;
  const last = turns.at(-1);
  const said = last?.from === 'flow' ? last.said : null;
  const say = (words: string) => { if (!words.trim()) return; setText(''); void talk.say(words); };
  // What was said last stays in sight, everything before it folds away.
  const [before, mine] = asked ? [turns, asked.text] : [turns.slice(0, -2), turns.at(-2)?.from === 'me' ? (turns.at(-2) as { text: string }).text : ''];
  return (
    <Sheet sign={<Icon name="message-circle" size={28} color={accent.mark} />} title="Talk it through first" onClose={onClose}>
      {before.length ? <More label="Earlier in this chat"><View style={{ gap: space.s }}>{before.map((t, i) => <Line key={i} turn={t} name={me.display_name} />)}</View></More> : null}
      {asked ? <View style={{ alignSelf: 'flex-end', maxWidth: '88%' }}><Bubble text={asked.text} /></View> : mine ? <More label="What you said"><Bubble text={mine} /></More> : null}
      {talk.loading ? <T kind="small">Opening your chat…</T> : asked?.error ? <Failed error={asked.error} onAgain={() => say(asked.text)} />
        : busy ? <T kind="small" accessibilityLiveRegion="polite">{`Flow is reading it. ${thinking} You can close this, the answer will be here.`}</T>
          : said ? (
            <View style={{ gap: space.m }} accessibilityLiveRegion="polite">
              <Safety text={said.safety} />
              <T>{said.reply}</T>
              {said.draft ? <DraftCard draft={said.draft} /> : null}
              {said.draft && onAsk ? <Button icon="clock" label={`Ask ${partnerName} for a time`} onPress={() => { tick(); onAsk(said.draft!); }} /> : null}
              {said.question ? <T kind="label" size={17}>{said.question}</T> : null}
            </View>
          ) : <T>{`Let it out however it comes, there’s no wrong way to say it. Flow helps you find what matters most, and the words for it. ${partnerName} never sees this.`}</T>}
      {busy || talk.loading || (said && !said.answers.length) ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>{(said ? said.answers : starts).slice(0, 4).map((s) => <Button key={s} small kind="soft" label={s} onPress={() => say(s)} />)}</View>
      )}
      <NoteField label={!said ? 'What’s going on?' : draft ? 'Not quite right? Say what to change' : 'In your own words'} value={text} onChangeText={setText} maxLength={6000} style={{ minHeight: said ? 64 : 120 }} editable={!busy} />
      <Button kind={said?.draft && !text.trim() ? 'soft' : 'solid'} label={busy ? 'Reading…' : 'Send to Flow'} busy={busy} disabled={!text.trim() || talk.loading} onPress={() => say(text)} />
      <FlowNote>{`Flow gets what you write here and how the two of you communicate, from your profiles. Nothing goes to ${partnerName} until you ask for a time, and then only what you see there.`}</FlowNote>
      <Talks talk={talk} />
    </Sheet>
  );
}

/** What someone takes into the conversation. */
export function DraftCard({ draft }: { draft: Draft }) {
  const accent = useAccent();
  const part = (label: string, text: string, size?: number) => <View style={{ gap: 2 }}><T kind="small" strong color={accent.strong}>{label}</T><T size={size}>{text}</T></View>;
  return (
    <Card tint>
      {part('What it’s really about', draft.point)}
      {part('You could say', draft.words, 18)}
      {part('If it drifts off', draft.back)}
    </Card>
  );
}

function Line({ turn, name }: { turn: PrepTurn; name: string }) {
  return (
    <View>
      <T kind="small" size={12}>{turn.from === 'me' ? name : 'Flow'}</T>
      <T kind="small">{turn.from === 'me' ? turn.text : [turn.said.reply, turn.said.draft && `“${turn.said.draft.words}”`, turn.said.question].filter(Boolean).join(' ')}</T>
    </View>
  );
}
