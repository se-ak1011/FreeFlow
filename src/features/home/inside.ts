import type { TaskStep } from '../../lib/types.ts';

/** A task inside a to-do while it is being written. It has no id until it is saved. */
export type StepDraft = Pick<TaskStep, 'title' | 'done_at'> & { id?: string };

export const inOrder = (steps: TaskStep[]) => [...steps].sort((a, b) => a.place - b.place || a.title.localeCompare(b.title));
/** How far a to-do is, in words. */
export const howFar = (steps: Pick<TaskStep, 'done_at'>[]) => (steps.length ? `${steps.filter((s) => s.done_at).length} of ${steps.length} done` : null);

/** The same for a circle. */
export const partOf = (steps: Pick<TaskStep, 'done_at'>[]) => ({ done: steps.filter((s) => s.done_at).length, total: steps.length });

/** What to save after the tasks of a to-do were written, changed or taken off. Ones the other person added meanwhile stay. */
export function changesTo(before: TaskStep[], after: StepDraft[]) {
  const written = after.map((s) => ({ ...s, title: s.title.trim() }));
  const kept = written.filter((s) => s.title);
  const last = Math.max(-1, ...before.map((s) => s.place));
  return {
    removed: before.filter((b) => !kept.some((s) => s.id === b.id)).map((b) => b.id),
    renamed: kept.flatMap((s) => { const old = before.find((b) => b.id === s.id); return old && old.title !== s.title ? [{ id: old.id, title: s.title }] : []; }),
    added: kept.filter((s) => !s.id).map((s, i) => ({ title: s.title, place: last + 1 + i })),
  };
}
