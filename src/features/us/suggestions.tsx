import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BoardCard, Few, Hint, Item, More } from '@/components/board';
import { Chips, DateField, Field, Sheet, TimeField } from '@/components/forms';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useSuggestions } from '@/features/dashboard/data';
import { AskFlow } from './alone';
import { useAction } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { success, tick } from '@/lib/haptics';
import type { Suggestion } from '@/lib/types';
import { radius, space } from '@/theme';
import { answerSuggestion, deleteSuggestion, suggest } from './api';
import { ideaStage, ideaStatus, isLive, saidText, whenText } from './ideas';
import { talkWhen } from './talk';

const examples = ['Date night', 'A film on the sofa', 'A walk', 'Takeaway', 'An early night'];
export interface When { day: string | null; starts: string | null }

export function WhenFields({ value, onChange, needed, plain, any = 'Any time' }: { /** What no day is called. */ any?: string; /** Without the time. */ plain?: boolean; value: When; onChange: (value: When) => void; /** It needs a day. */ needed?: boolean }) {
  const [other, setOther] = useState(false);
  const [now, tomorrow] = [today(), addDays(today(), 1)];
  const chosen = other || (value.day && value.day !== now && value.day !== tomorrow) ? 'other' : value.day ?? 'any';
  return (
    <View style={{ gap: space.l }}>
      <Chips label="When?" value={chosen} options={[{ value: now, label: 'Today' }, { value: tomorrow, label: 'Tomorrow' }, { value: 'other', label: 'Another day' }, ...(needed ? [] : [{ value: 'any', label: any }])]}
        onChange={(v) => { setOther(v === 'other'); onChange(v === 'any' || v === 'other' ? { day: null, starts: null } : { ...value, day: v }); }} />
      {chosen === 'other' ? <DateField label="Which day?" value={value.day} onChange={(day) => onChange({ ...value, day })} /> : null}
      {value.day && !plain ? <TimeField label="What time? (optional)" value={value.starts?.slice(0, 5) ?? null} onChange={(starts) => onChange({ ...value, starts })} /> : null}
    </View>
  );
}

/** A sticky note on the other's Home: something nice to say yes or no to, or just a few words. */
export function SuggestSheet({ onClose, start }: { onClose: () => void; start?: 'note' }) {
  const { mark } = useAccent();
  const { partnerName, relationshipId } = useCouple();
  const { act, busy } = useAction();
  const [asks, setAsks] = useState(start !== 'note');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [when, setWhen] = useState<When>({ day: today(), starts: null });
  const send = async () => {
    if (await act(() => suggest(relationshipId, asks ? { title: title.trim(), note: note.trim(), asks, ...when } : { title: title.trim(), note: '', asks, day: null, starts: null }))) { success(); onClose(); }
  };
  return (
    <Sheet sign={<Icon name="edit-3" size={28} color={mark} />} title={`Sticky note for ${partnerName}`} onClose={onClose}>
      <Chips label="What kind?" value={asks} options={[{ value: true, label: 'A suggestion' }, { value: false, label: 'Just a note' }]} onChange={setAsks} />
      <Field label={asks ? 'What would be nice?' : 'What do you want to say?'} value={title} onChangeText={setTitle} maxLength={200} {...(!asks && { multiline: true, style: { minHeight: 84 } })} />
      {title || !asks ? null : <Chips options={examples.map((e) => ({ value: e, label: e }))} value="" onChange={setTitle} />}
      {asks ? (
        <>
          <WhenFields plain value={when} onChange={setWhen} />
          <More label="Add a time or a note">
            {when.day ? <TimeField label="What time?" value={when.starts} onChange={(starts) => setWhen({ ...when, starts })} /> : null}
            <Field label="A note" value={note} onChangeText={setNote} maxLength={2000} multiline style={{ minHeight: 64 }} />
          </More>
        </>
      ) : null}
      <T kind="small">It hangs on {partnerName}’s Home until {asks ? 'you have an answer' : 'they swipe it away'}, and isn’t kept after that.</T>
      <Button icon="send" label="Stick it on" busy={busy} disabled={!title.trim()} onPress={() => void send()} />
    </Sheet>
  );
}

/** One suggestion: what was said about it, and what you can say. */
export function SuggestionSheet({ suggestion: start, onClose, retime }: { suggestion: Suggestion; onClose: () => void; /** Begins with another time. */ retime?: boolean }) {
  const accent = useAccent();
  const { me, partnerName, nameOf } = useCouple();
  const { act, busy } = useAction();
  // As it is now: the other person may answer while this is open.
  const s = useSuggestions().data?.find((o) => o.id === start.id) ?? start;
  const stage = ideaStage(s, me.id);
  /** Another day for a talk is usually at the same hour. */
  const elsewhen: When = { day: null, starts: s.talk ? s.starts : null };
  /** They were asked to say when. */
  const mine = s.talk && !s.day && stage === 'answer';
  const [note, setNote] = useState('');
  const [other, setOther] = useState<When | null>(retime || mine ? elsewhen : null);
  const answer = async (what: 'yes' | 'no' | 'time' | 'note') => {
    if (!await act(() => answerSuggestion(s.id, what, note.trim(), what === 'time' ? other : null))) return;
    success();
    setNote('');
    setOther(null);
    if (what !== 'note') onClose();
  };
  const remove = () => confirm(s.asks ? 'Delete this suggestion?' : 'Delete this note?', s.event_id ? 'It stays in the calendar.' : 'It will be removed for both of you.', 'Delete', async () => { if (await act(() => deleteSuggestion(s.id))) onClose(); });
  const lines = [...(s.note ? [{ id: 'first', who: s.created_by, text: `${nameOf(s.created_by)}: ${s.note}` }] : []), ...s.suggestion_notes.map((n) => ({ id: n.id, who: n.author_id, text: saidText(n, nameOf(n.author_id)) }))];
  const another = <Button kind="soft" icon="clock" label={stage === 'waiting' ? 'Change the time' : s.talk ? 'Another time suits me better' : 'Another time'} onPress={() => { tick(); setOther(elsewhen); }} />;
  return (
    <Sheet title={s.title} onClose={onClose}>
      <View style={{ gap: 2 }}>
        {s.asks ? <T kind="heading" size={20} accessibilityRole="text">{s.talk ? talkWhen(s) : whenText(s.day, s.starts)}</T> : null}
        <T kind="small">{{
          note: s.created_by === me.id ? `It hangs on ${partnerName}’s Home until they swipe it away.` : 'Swipe it away on Home once you’ve read it.',
          answer: mine ? `${partnerName} would like to talk, and you choose when. Pick a time when you have room for it.` : s.talk ? `${partnerName} would like to talk. If now isn’t good, choose a time that is, so you both know it will happen.` : `${partnerName} would like to know what you think.`, waiting: `Waiting for ${partnerName}.`, yes: s.event_id ? 'You both said yes. It’s in the calendar.' : 'You both said yes.', no: 'Not this time.', over: 'The day has passed.',
        }[stage]}</T>
      </View>
      {lines.length ? (
        <View style={{ gap: space.s }}>
          {lines.map((l) => (
            <View key={l.id} style={{ alignSelf: l.who === me.id ? 'flex-end' : 'flex-start', maxWidth: '88%', paddingHorizontal: space.m, paddingVertical: space.s, borderRadius: radius.s, backgroundColor: accent.soft }}><T kind="small" size={14.5} color={accent.strong}>{l.text}</T></View>
          ))}
        </View>
      ) : null}
      {other ? <WhenFields needed value={other} onChange={setOther} /> : null}
      {s.asks ? <Field label="A note (optional)" value={note} onChangeText={setNote} maxLength={2000} multiline style={{ minHeight: 56 }} /> : null}
      {other ? (
        <>
          <Button icon="send" label={mine ? 'This is a good time' : 'Suggest this time'} busy={busy} disabled={!other.day} onPress={() => void answer('time')} />
          {mine ? <Button kind="soft" icon="life-buoy" label="Help with this talk" onPress={() => { onClose(); router.push('/us/talk', { withAnchor: true }); }} /> : null}
          <Button kind="plain" label={mine ? 'Not now' : 'Back'} onPress={() => (mine ? onClose() : setOther(null))} />
        </>
      ) : (
        <>
          {stage === 'answer' ? <Button icon="check" label="Yes" busy={busy} onPress={() => void answer('yes')} /> : null}
          {note.trim() && stage !== 'answer' ? <Button icon="send" label="Send the note" busy={busy} onPress={() => void answer('note')} /> : null}
          {s.asks ? another : null}
          {s.talk ? <Button kind="soft" icon="life-buoy" label="Help with this talk" onPress={() => { onClose(); router.push('/us/talk', { withAnchor: true }); }} /> : null}
          {/* Not a flat no to someone who needs to talk. */}
          {!s.talk && (stage === 'answer' || stage === 'yes') ? <Button kind="soft" icon="x" label={stage === 'yes' ? 'It can’t happen after all' : 'No, not this time'} disabled={busy} onPress={() => void answer('no')} /> : null}
          {stage === 'answer' && note.trim() ? <Button kind="plain" label="Only send the note" disabled={busy} onPress={() => void answer('note')} /> : null}
          {stage === 'answer' ? null : <Button kind="danger" label={stage === 'waiting' || (stage === 'note' && s.created_by === me.id) ? 'Take it back' : 'Delete'} onPress={remove} />}
        </>
      )}
    </Sheet>
  );
}

/** A few words instead of a yes or no, such as "Not tonight, rather fish". */
export function WordsSheet({ suggestion: s, onClose, onSent, onTime }: { suggestion: Suggestion; onClose: () => void; onSent: (words: string) => void; onTime: () => void }) {
  const { partnerName } = useCouple();
  const { act, busy } = useAction();
  const [words, setWords] = useState('');
  const send = async () => {
    if (await act(() => answerSuggestion(s.id, 'note', words.trim(), null))) { success(); onSent(words.trim()); }
  };
  return (
    <Sheet title={s.title} onClose={onClose}>
      <Field label={`What do you want to say to ${partnerName}?`} autoFocus value={words} onChangeText={setWords} maxLength={2000} multiline style={{ minHeight: 84 }} />
      <Button icon="send" label="Send" busy={busy} disabled={!words.trim()} onPress={() => void send()} />
      <Button kind="soft" icon="clock" label="Another time instead" onPress={onTime} />
    </Sheet>
  );
}

export function SuggestionsCard() {
  const { me, partner, partnerName } = useCouple();
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Suggestion | null>(null);
  const live = (useSuggestions().data ?? []).filter((s) => isLive(ideaStage(s, me.id)));
  const order = { note: 1, answer: 0, waiting: 1, yes: 2, no: 3, over: 4 };
  live.sort((a, b) => order[ideaStage(a, me.id)] - order[ideaStage(b, me.id)] || (a.day ?? '9999').localeCompare(b.day ?? '9999'));
  return (
    <BoardCard title={partner ? 'Suggestions' : 'Ideas for two'} icon="send" tone="aubergine" href="/us/suggestions">
      <Few items={live} max={3}>{(s) => <Item key={s.id} title={s.title} detail={ideaStatus(s, me.id, partnerName)} onPress={() => setOpen(s)} />}</Few>
      {live.length ? null : <Hint>{partner ? 'Date night? A walk? Send it over, and get a yes, a no or another time.' : 'Date night? A walk? What you like goes straight in your calendar.'}</Hint>}
      {partner ? <Button small kind="soft" label="Suggest something" onPress={() => setAdding(true)} /> : <AskFlow small about="ideas" />}
      {partner ? <Button small kind="plain" icon="message-circle" label="A time to talk" onPress={() => router.push('/us/talk', { withAnchor: true })} /> : null}
      {adding ? <SuggestSheet onClose={() => setAdding(false)} /> : null}
      {open ? <SuggestionSheet suggestion={open} onClose={() => setOpen(null)} /> : null}
    </BoardCard>
  );
}
