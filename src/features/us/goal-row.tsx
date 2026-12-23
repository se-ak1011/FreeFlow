import { Progress, Row } from '@/components/ui';
import type { Goal } from '@/lib/types';
import { goalCategories, ratings } from './content';

export function GoalRow({ goal }: { goal: Goal }) {
  const total = goal.goal_commitments.length;
  const done = goal.goal_commitments.filter((c) => c.done_at).length;
  const detail = [
    goalCategories.find((c) => c.value === goal.category)?.label,
    total ? `${done} of ${total} done` : null,
    goal.goal_reviews[0] ? ratings.find((r) => r.value === goal.goal_reviews[0].rating)?.label.toLowerCase() : null,
  ].filter(Boolean).join(', ');
  return (
    <Row icon={goal.kind === 'goal' ? 'flag' : 'check-circle'} tone="violet" title={goal.title} detail={detail}
      below={total ? <Progress done={done} total={total} tone="violet" /> : null}
      href={{ pathname: '/us/goals/[id]', params: { id: goal.id } }} />
  );
}
