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

export type Stage = 'answer' | 'waiting' | 'yes' | 'no' | 'over';
/** Where a suggestion is, for one of the two. Without an answer it is over once its day is. */
export function ideaStage(s: Pick<Suggestion, 'state' | 'day' | 'asked_by'>, me: string, now = today()): Stage {
  if (s.state === 'no') return 'no';
  if (s.day && s.day < now) return 'over';
  return s.state === 'yes' ? 'yes' : s.asked_by === me ? 'waiting' : 'answer';
}
/** Still something to look at: a question, or a plan that is ahead. */
export const isLive = (stage: Stage) => stage === 'answer' || stage === 'waiting' || stage === 'yes';

export function ideaStatus(s: Suggestion, me: string, partner: string, now = today()): string {
  const when = inside(whenText(s.day, s.starts, now));
  switch (ideaStage(s, me, now)) {
    case 'answer': return `${partner} asks: ${when}?`;
    case 'waiting': return `Waiting for ${partner}, ${when}`;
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
