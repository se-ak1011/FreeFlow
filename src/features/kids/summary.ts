import { addDays, toDay } from '../../lib/dates.ts';
import type { KidProgress } from '../../lib/types.ts';

export interface Summary {
  /** Days of the last seven on which something was done. */
  days: number;
  games: number; coloured: number; watched: number;
  /** Of all coin rounds this week, how many were right the first time, from 0 to 1. Null without any. */
  right: number | null;
  /** The same for the week before, to see whether it goes better. */
  before: number | null;
}

const share = (rows: KidProgress[]) => {
  const total = rows.reduce((n, r) => n + (r.total ?? 0), 0);
  return total ? rows.reduce((n, r) => n + (r.score ?? 0), 0) / total : null;
};

/** What a child did in the last seven days. */
export function summarize(progress: KidProgress[], child: string, today: string): Summary {
  const rows = progress.filter((p) => p.child_id === child).map((p) => ({ ...p, day: toDay(new Date(p.created_at)) }));
  const from = addDays(today, -6);
  const week = rows.filter((r) => r.day >= from);
  const of = (activity: KidProgress['activity']) => week.filter((r) => r.activity === activity);
  return {
    days: new Set(week.map((r) => r.day)).size, games: of('coins').length, coloured: of('colouring').length, watched: of('video').length,
    right: share(of('coins')), before: share(rows.filter((r) => r.activity === 'coins' && r.day < from && r.day >= addDays(from, -7))),
  };
}
