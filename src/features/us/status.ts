import { addDays, dayLabel, toDay, today } from '../../lib/dates.ts';
import type { Bridge, CheckIn, Submission } from '../../lib/types.ts';
import { bridgeStage } from './bridge.ts';

export type Stage = 'answer' | 'waiting' | 'together';

/** Where an activity stands for this person: still to answer, waiting for the partner, or open to both. */
export function stageOf(activityId: string, submissions: Submission[], me: string): Stage {
  const by = submissions.filter((s) => s.activity_id === activityId).map((s) => s.user_id);
  if (!by.includes(me)) return 'answer';
  return by.some((id) => id !== me) ? 'together' : 'waiting';
}

/** Dashboard line for the latest check-in, or for when the next one is due. `checkIns` is newest first. */
export function checkInStatus(
  checkIns: CheckIn[], submissions: Submission[], me: string, partnerName: string, everyDays: number, now = today(),
): { title: string; detail: string; due: boolean } {
  const latest = checkIns[0];
  if (!latest) return { title: 'Start your first check-in', detail: 'A few questions you each answer on your own, then read together.', due: true };
  const stage = stageOf(latest.id, submissions, me);
  if (stage === 'answer') {
    const partnerDone = submissions.some((s) => s.activity_id === latest.id);
    return { title: 'Your check-in is open', detail: partnerDone ? 'Your partner has answered. Add yours to read both.' : 'Take a few minutes to answer.', due: false };
  }
  if (stage === 'waiting') return { title: 'Your answers are in', detail: `Waiting for ${partnerName}.`, due: false };
  const next = addDays(toDay(new Date(latest.created_at)), everyDays);
  return next <= now
    ? { title: 'Time for a check-in', detail: 'Start a new one whenever you both have a moment.', due: true }
    : { title: 'You are up to date', detail: `Next check-in: ${dayLabel(next, now)}.`, due: false };
}

/** Something the other one did that waits for this person. */
export interface Nudge { id: string; from: 'check-in' | 'bridge' | 'read'; title: string; text: string; go: string; path: `/us/check-ins/${string}` | `/us/bridges/${string}` }
const minutesFor = 'It takes about five minutes.';
/** How long after both have answered it is still news. */
const news = 7;

/** So that answers never lie there without the other one knowing. What needs an answer comes first. */
export function nudgesOf(checkIns: CheckIn[], submissions: Submission[], bridges: Pick<Bridge, 'id' | 'created_by' | 'opened_at' | 'finished_at' | 'result' | 'bridge_sides'>[], me: string, partner: string, now = today()): Nudge[] {
  const list: Nudge[] = [];
  const recent = (stamp: string) => addDays(toDay(new Date(stamp)), news) >= now;
  const latest = checkIns[0];
  const theirs = latest && submissions.find((s) => s.activity_id === latest.id && s.user_id !== me);
  const stage = latest && stageOf(latest.id, submissions, me);
  const path = `/us/check-ins/${latest?.id}` as const;
  if (stage === 'answer' && theirs) list.push({ id: latest.id, from: 'check-in', title: `${partner} did your check-in`, text: `The answers are waiting for you. Add yours, and you both see everything. ${minutesFor}`, go: 'Answer mine', path });
  else if (stage === 'answer' && latest.created_by && latest.created_by !== me) list.push({ id: latest.id, from: 'check-in', title: `${partner} started a check-in`, text: `A few questions about the two of you. ${minutesFor}`, go: 'Answer mine', path });
  for (const bridge of bridges.filter((b) => b.created_by !== me && b.opened_at && bridgeStage(b as Bridge, me) === 'write')) list.push({ id: bridge.id, from: 'bridge', title: `${partner} would like to understand you`, text: 'There’s a bridge open. Write your side when you’re ready, in your own words.', go: 'Have a look', path: `/us/bridges/${bridge.id}` });
  const mine = latest && submissions.find((s) => s.activity_id === latest.id && s.user_id === me);
  // Whoever was last was there when it opened.
  if (stage === 'together' && theirs && mine && theirs.submitted_at > mine.submitted_at && recent(theirs.submitted_at)) {
    list.push({ id: `${latest.id}:read`, from: 'read', title: `${partner} answered too`, text: 'Your check-in is open for you both. Maybe read it together?', go: 'Read it', path });
  }
  for (const bridge of bridges.filter((b) => b.created_by === me && bridgeStage(b as Bridge, me) === 'done' && recent(b.finished_at!))) {
    list.push({ id: `${bridge.id}:read`, from: 'read', title: 'Your bridge is ready', text: `${partner} wrote their side too. You can both read what Flow made of it.`, go: 'Read it', path: `/us/bridges/${bridge.id}` });
  }
  return list;
}
