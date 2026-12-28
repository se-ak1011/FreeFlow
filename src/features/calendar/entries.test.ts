import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HouseEvent } from '../../lib/types.ts';
import { entriesBetween, lanes, onDay, weekLabel, weekOf } from './entries.ts';

const event = (id: string, event_date: string, more: Partial<HouseEvent> = {}): HouseEvent =>
  ({ id, title: id, description: '', event_date, start_time: null, end_time: null, assigned_to: null, tag_id: null, end_date: null, repeats: 'once', repeats_until: null, place: '', voice_path: null, created_by: null, created_at: '', ...more });
const none = { events: [], tags: [], tasks: [], notes: [], money: [] };
const days = (events: HouseEvent[], from: string, to: string) => entriesBetween({ ...none, events }, from, to, '#000').map((e) => (e.from === e.to ? e.from : `${e.from}/${e.to}`));

test('events fall on their own days, repeat, and stop repeating', () => {
  assert.deepEqual(days([event('a', '2026-01-10')], '2026-01-01', '2026-01-31'), ['2026-01-10']);
  assert.deepEqual(days([event('a', '2026-01-05', { repeats: 'weekly', repeats_until: '2026-01-20' })], '2026-01-01', '2026-01-31'), ['2026-01-05', '2026-01-12', '2026-01-19']);
  assert.deepEqual(days([event('a', '1990-02-03', { repeats: 'yearly' })], '2026-01-01', '2026-12-31'), ['2026-02-03']);
});

test('something that started before still shows, also when it repeats', () => {
  assert.deepEqual(days([event('a', '2025-12-30', { end_date: '2026-01-02' })], '2026-01-01', '2026-01-31'), ['2025-12-30/2026-01-02']);
  assert.deepEqual(days([event('a', '2024-12-30', { end_date: '2025-01-02', repeats: 'yearly' })], '2026-01-01', '2026-01-31'), ['2025-12-30/2026-01-02']);
});

test('tags give the colour and can be left out', () => {
  const all = { ...none, tags: [{ id: 't', name: 'Health', color: 'teal' }], events: [event('a', '2026-01-10', { tag_id: 't' }), event('b', '2026-01-10')] };
  assert.deepEqual(entriesBetween(all, '2026-01-10', '2026-01-10', '#123').map((e) => e.color), ['#009688', '#123']);
  assert.deepEqual(entriesBetween(all, '2026-01-10', '2026-01-10', '#123', ['t']).map((e) => e.title), ['b']);
});

test('tasks and payments can be left out', () => {
  const task = { id: 'x', title: 'Tap', description: '', assigned_to: null, due_on: '2026-01-10', completed_at: null, created_by: null, created_at: '', voice_path: null, completed_by: null, outcome: '', outcome_at: null, urgency: null, outcome_voice_path: null, let_go: false, limit_from: null, start_urgency: 'green' as const, event_id: null, event: null, steps: [] };
  const item = { id: 'y', direction: 'out' as const, title: 'Rent', amount: 5, category: 'home', repeats: 'monthly' as const, starts_on: '2025-01-01', ends_on: null, paid_by: null };
  const titles = (hidden: string[]) => entriesBetween({ ...none, tasks: [task], money: [item] }, '2026-01-01', '2026-01-31', '#0', hidden).map((e) => e.title);
  assert.deepEqual(titles([]), ['Rent', 'Tap']);
  assert.deepEqual(titles(['money']), ['Tap']);
  assert.deepEqual(titles(['tasks', 'money']), []);
});

test('a trip is one line, and others move under it', () => {
  const week = weekOf('2026-01-07');
  assert.deepEqual([week[0], week[6]], ['2026-01-05', '2026-01-11']);
  const entries = entriesBetween({ ...none, events: [event('dentist', '2026-01-06'), event('trip', '2026-01-06', { end_date: '2026-01-08' }), event('dinner', '2026-01-09')] }, week[0], week[6], '#0');
  assert.deepEqual(lanes(entries, week).map((row) => row.map((e) => e?.title ?? '-').join(' ')), ['- trip trip trip dinner - -', '- dentist - - - - -']);
  assert.equal(onDay(entries, '2026-01-07').length, 1);
});

test('weeks are named by their first and last day', () => {
  assert.equal(weekLabel('2026-01-07'), '5 to 11 Jan 2026');
  assert.equal(weekLabel('2025-12-31'), '29 Dec to 4 Jan 2026');
});
