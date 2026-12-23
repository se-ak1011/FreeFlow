import { addDays, dayLabel, toDay, today } from '../../lib/dates.ts';
import type { CheckIn, Submission } from '../../lib/types.ts';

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
