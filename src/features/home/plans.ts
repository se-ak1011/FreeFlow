import { addDays, toDay, today } from '../../lib/dates.ts';
import type { Commitment, Goal, HouseholdNote, Task } from '../../lib/types.ts';

export type PlanStatus = 'done' | 'todo' | 'today' | 'overdue';
export type Plan = { id: string; status: PlanStatus; due: string | null } & (
  | { kind: 'task'; task: Task }
  | { kind: 'reminder'; note: HouseholdNote }
  | { kind: 'step'; step: Commitment; goal: Goal }
);

const urgency: Record<PlanStatus, number> = { overdue: 0, today: 1, todo: 2, done: 3 };

/**
 * Everything the two of you can tick off: tasks, reminders for the coming week and the commitments
 * of your goals. Finished ones count for seven days, so the chart shows how this week is going.
 * Most urgent first.
 */
export function collectPlans(tasks: Task[], notes: HouseholdNote[], goals: Goal[], now = today()): Plan[] {
  const statusOf = (doneAt: string | null, due: string | null): PlanStatus | null => {
    if (doneAt) return toDay(new Date(doneAt)) > addDays(now, -7) ? 'done' : null;
    if (!due || due > now) return 'todo';
    return due === now ? 'today' : 'overdue';
  };
  const plans: Plan[] = [];
  for (const task of tasks) {
    const status = statusOf(task.completed_at, task.due_on);
    if (status) plans.push({ id: task.id, kind: 'task', task, status, due: task.due_on });
  }
  for (const note of notes) {
    if (note.kind !== 'reminder' || (!note.done_at && note.remind_on! > addDays(now, 7))) continue;
    const status = statusOf(note.done_at, note.remind_on);
    if (status) plans.push({ id: note.id, kind: 'reminder', note, status, due: note.remind_on });
  }
  for (const goal of goals) {
    for (const step of goal.goal_commitments) {
      if (!step.done_at && goal.status !== 'active') continue;
      const status = statusOf(step.done_at, null);
      if (status) plans.push({ id: step.id, kind: 'step', step, goal, status, due: null });
    }
  }
  return plans.sort((a, b) => urgency[a.status] - urgency[b.status] || (a.due ?? '9999').localeCompare(b.due ?? '9999'));
}

export function countPlans(plans: Plan[]): Record<PlanStatus, number> {
  const counts = { done: 0, todo: 0, today: 0, overdue: 0 };
  for (const plan of plans) counts[plan.status]++;
  return counts;
}
