import { dayLabel, today } from '../../lib/dates.ts';
import type { Suggestion, SuggestionNote } from '../../lib/types.ts';

/** When it would be, in words. */
export function whenText(day: string | null, starts: string | null, now = today()): string {
  if (!day) return 'Any time';
  const time = starts?.slice(0, 5);
  if (day === now && time && time >= '17:00') return `Tonight, ${time}`;
  return `${dayLabel(day, now)}${time ? `, ${time}` : ''}`;
}
const inside = (text: string) => text.replace(/^(To|Any|Ye)/, (s) => s.toLowerCase());

export type Stage = 'note' | 'answer' | 'waiting' | 'yes' | 'no' | 'over';
/** Where a suggestion is, for one of the two. Without an answer it is over once its day is. */
export function ideaStage(s: Pick<Suggestion, 'state' | 'day' | 'asked_by' | 'asks'>, me: string, now = today()): Stage {
  if (!s.asks) return 'note';
  if (s.state === 'no') return 'no';
  if (s.day && s.day < now) return 'over';
  return s.state === 'yes' ? 'yes' : s.asked_by === me ? 'waiting' : 'answer';
}
/** What hangs on someone's Home: questions first, then the latest. Not what they had the last word in themselves. */
export function hanging(all: Suggestion[], me: string, now = today()): Suggestion[] {
  const asks = (s: Suggestion) => (ideaStage(s, me, now) === 'answer' ? 0 : 1);
  return all.filter((s) => (asks(s) === 0 || s.changed_by !== me) && !s.gone_for.includes(me)).sort((a, b) => asks(a) - asks(b) || b.changed_at.localeCompare(a.changed_at));
}
/** Whether it can be swiped away: anything but a question that still has no answer. Words are an answer too. */
export const settled = (s: Suggestion, me: string, now = today()) =>
  ideaStage(s, me, now) !== 'answer' || (s.suggestion_notes.at(-1)?.said === 'note' && s.suggestion_notes.some((n) => n.author_id === me));
/** Still something to look at: a question, or a plan that is ahead. */
export const isLive = (stage: Stage) => stage === 'note' || stage === 'answer' || stage === 'waiting' || stage === 'yes';

export function ideaStatus(s: Suggestion, me: string, partner: string, now = today()): string {
  const when = inside(whenText(s.day, s.starts, now));
  switch (ideaStage(s, me, now)) {
    case 'note': return s.created_by === me ? `On ${partner}’s Home` : `A note from ${partner}`;
    case 'answer': return s.talk && !s.day ? `${partner} asks: when suits you?` : `${partner} asks: ${when}?`;
    case 'waiting': return s.talk && !s.day ? `Waiting for ${partner} to choose a time` : `Waiting for ${partner}, ${when}`;
    case 'yes': return `Yes, ${when}`;
    case 'no': return 'Not this time';
    case 'over': return s.state === 'yes' ? `It was ${inside(dayLabel(s.day!, now))}` : 'The day has passed';
  }
}

/** One thing somebody said, in a line. */
export function saidText(note: Pick<SuggestionNote, 'said' | 'body' | 'day' | 'starts'>, name: string, now = today()): string {
  const [who, had] = name === 'You' ? ['You', 'You said'] : [name, `${name} said`];
  const start = { yes: `${had} yes`, no: `${had} no`, time: `${who}: rather ${inside(whenText(note.day, note.starts, now))}`, note: '' }[note.said];
  if (note.said === 'note') return `${who}: ${note.body}`;
  return note.body ? `${start}. ${note.body}` : start;
}
/** The last thing the other person did with it. */
export function lastWord(s: Suggestion, partner: { id: string; name: string }, now = today()): string {
  const last = s.suggestion_notes.at(-1);
  return last && last.author_id === partner.id ? saidText(last, partner.name, now) : `${partner.name} suggests this: ${inside(whenText(s.day, s.starts, now))}`;
}
