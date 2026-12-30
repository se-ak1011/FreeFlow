import type { Draft, Prepared, Suggestion } from '../../lib/types.ts';
import { ideaStage, isLive, whenText } from './ideas.ts';

/** What someone hopes for. Knowing it before is half of the conversation. */
export type Need = 'heard' | 'understand' | 'solve' | 'close';
export const needs: { value: Need; label: string; says: string }[] = [
  { value: 'heard', label: 'Just listen', says: 'I’d like you to just listen, there’s nothing to fix.' },
  { value: 'understand', label: 'Understand each other', says: 'I’d like us to understand each other better.' },
  { value: 'solve', label: 'Find a way together', says: 'I’d like us to find a way together.' },
  { value: 'close', label: 'Be close', says: 'I’d like us to be close while we talk.' },
];
/** So that nobody spends the day fearing the worst. */
export type Calm = 'okay' | 'mind' | 'hard';
export const calms: { value: Calm; label: string }[] = [
  { value: 'okay', label: 'We’re okay' }, { value: 'mind', label: 'It’s been on my mind' }, { value: 'hard', label: 'This is hard for me to say' },
];

export const talkTitle = 'A time to talk';
/** When it is, or that the other one still chooses. */
export const talkWhen = (s: Pick<Suggestion, 'day' | 'starts'>) => (s.day ? whenText(s.day, s.starts) : 'When you’re ready');
/** One thing said while getting ready with Flow. */
export type PrepTurn = { from: 'me'; text: string } | { from: 'flow'; said: Prepared };
export const lastDraft = (turns: PrepTurn[]): Draft | null => turns.reduce<Draft | null>((last, t) => (t.from === 'flow' && t.said.draft) || last, null);
/** The chat so far, as Flow gets it back. */
export const preparedText = (turns: PrepTurn[]) => turns.slice(-30).map((t) => (t.from === 'me' ? t : {
  from: t.from,
  text: [t.said.reply, t.said.draft && `(Your draft. The point: ${t.said.draft.point} To say: ${t.said.draft.words} If it drifts: ${t.said.draft.back} What the partner reads: ${t.said.draft.about})`, t.said.question].filter(Boolean).join(' ').slice(0, 7000),
}));
/** The talk that is coming, in words for Flow. */
export function arrangedText(all: Suggestion[], me: string, partner: string): string | null {
  const s = all.find((one) => one.talk && isLive(ideaStage(one, me)));
  if (!s) return null;
  return `${s.created_by === me ? 'The reader' : partner} asked for it. When: ${s.day ? whenText(s.day, s.starts) : 'not chosen yet'}${s.state === 'yes' ? ', both said yes' : ''}. What was written with it: ${s.note.slice(0, 2000) || 'nothing'}`;
}

/** What the other one reads with it. */
export const askText = (need: Need | null, calm: Calm[], about: string) => [
  calms.filter((c) => calm.includes(c.value)).map((c) => `${c.label}.`).join(' '),
  needs.find((n) => n.value === need)?.says,
  about.trim() && `It’s about: ${about.trim().replace(/[.\s]+$/, '')}.`,
].filter(Boolean).join(' ');

export interface Words { what: string; feel: string; help: string }
export const noWords: Words = { what: '', feel: '', help: '' };
const piece = (text: string) => { const t = text.trim().replace(/[.,\s]+$/, ''); return /^I\b/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); };
/** Three short sentences that start with yourself instead of with "you always". Only what they filled in. */
export const inWords = ({ what, feel, help }: Words) => [
  what.trim() && feel.trim() ? `When ${piece(what)}, I feel ${piece(feel)}.` : what.trim() ? `I want to talk about when ${piece(what)}.` : feel.trim() ? `I feel ${piece(feel)}.` : '',
  help.trim() ? `What would help me is ${piece(help)}.` : '',
].filter(Boolean).join(' ');
/** Words that make the other one defend themselves before they have heard the rest. */
export const sharp = (words: Words) => /\b(always|never|every (single )?time|your fault|you should)\b/i.exec(Object.values(words).join(' '))?.[0].toLowerCase();

/** For when nothing comes, or too much. */
export const phrases = [
  'What I hear is… Is that right?', 'Can you say a bit more about that?', 'I need a moment to think.',
  'I’m getting overwhelmed, and I do want to finish this.', 'I didn’t know that. Thank you for telling me.', 'We’re on the same side.',
];
/** Whose turn it is, for how long. One talks, then the other says back what they heard, and then the other way round. */
export const turn = { talk: 3 * 60_000, back: 60_000, rest: 20 * 60_000 };
export type Step = 0 | 1 | 2 | 3;
export const stepOf = (step: Step, me: string, partner: string) => {
  const [speaks, hears] = step < 2 ? [me, partner] : [partner, me];
  return step % 2 ? { title: `${hears} says it back`, text: `“What I hear is…” Then ${speaks} says whether that’s right.`, length: turn.back }
    : { title: `${speaks} talks`, text: `${hears} only listens. No answers yet, and nothing to fix.`, length: turn.talk };
};
