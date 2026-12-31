import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { KidProgress } from '../../lib/types.ts';
import { summarize } from './summary.ts';

let n = 0;
const row = (day: string, activity: KidProgress['activity'], score: number | null = null, child_id = 'a'): KidProgress =>
  ({ id: String(n++), child_id, activity, detail: '', score, total: score === null ? null : 5, created_at: `${day}T12:00:00` });

test('a week of a child, next to the week before', () => {
  const all = [row('2026-05-12', 'coins', 4), row('2026-05-12', 'colouring'), row('2026-05-06', 'coins', 5), row('2026-05-05', 'coins', 2), row('2026-04-20', 'coins', 0), row('2026-05-12', 'video', null, 'b')];
  assert.deepEqual(summarize(all, 'a', '2026-05-12'), { days: 2, games: 2, coloured: 1, watched: 0, learnt: 0, loved: [], right: 0.9, before: 0.4 });
  assert.deepEqual(summarize([], 'a', '2026-05-12'), { days: 0, games: 0, coloured: 0, watched: 0, learnt: 0, loved: [], right: null, before: null });
});

test('what a child comes back to', () => {
  const learn = (detail: string, day = '2026-05-10') => ({ ...row(day, 'learn'), detail });
  const s = summarize([learn('Motorbikes: Tourer'), learn('Motorbikes: Tourer'), learn('Motorbikes: Scooter'), learn('Motorbikes: Tourer', '2026-04-25')], 'a', '2026-05-12');
  assert.equal(s.learnt, 3);
  assert.deepEqual(s.loved, [{ what: 'Motorbikes: Tourer', times: 3 }]);
});
