import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DayMark, KidWant, RoutineItem } from '../../lib/types.ts';
import { headsUp } from '../kids/heads-up.ts';
import { busyOn, freeTime, partOf, placed, planDay, toMinute, toTime, type Fixed, type Loose, type Slot } from './plan.ts';

const item = (id: string, starts: string, more: Partial<RoutineItem> = {}): RoutineItem => ({ id, title: id, picture: null, starts, minutes: 30, days: [1, 2, 3, 4, 5, 6, 7], for_kids: false, child_id: null, ...more });
const event = (id: string, from: string, to: string, shared = true): Fixed => ({ id, title: id, from: toMinute(from), to: toMinute(to), color: '', person: shared ? null : 'me', kind: 'event', shared });
const task = (id: string): Loose => ({ id, title: id, urgency: 'red', person: null, kind: 'task' });
const mark = (item_id: string, more: Partial<DayMark>): DayMark => ({ day: '2026-12-26', item_id, at: null, state: null, ...more });
const day = '2026-12-26'; // a Saturday
const plan = (more: Partial<Parameters<typeof planDay>[0]>) => planDay({ day, now: null, fixed: [], routine: [], marks: [], wants: [], loose: [], ...more });
const times = (slots: Slot[]) => slots.map((s) => `${toTime(s.from)} ${s.id}`);

test('meals stay at their time, and move as little as possible for an appointment', () => {
  const routine = [item('lunch', '12:30'), item('breakfast', '08:00')];
  assert.deepEqual(times(plan({ routine }).slots), ['08:00 breakfast', '12:30 lunch']);
  assert.deepEqual(times(plan({ routine, fixed: [event('dentist', '12:15', '13:00')] }).slots), ['08:00 breakfast', '12:15 dentist', '13:00 lunch']);
  assert.deepEqual(times(plan({ routine, fixed: [event('dentist', '12:45', '14:00')] }).slots), ['08:00 breakfast', '12:15 lunch', '12:45 dentist']);
  // In between two appointments there has to be room.
  assert.deepEqual(placed(item('x', '12:30'), [event('a', '12:00', '13:00'), event('b', '13:15', '14:00')]), { from: 690, to: 720 });
  // Something that takes all day moves nothing.
  assert.equal(placed(item('x', '12:30'), [event('a', '06:00', '22:00')]).from, 750);
});

test('the kids only make room for what everybody goes to', () => {
  const fixed = [event('mine', '12:15', '13:00', false)];
  assert.equal(plan({ fixed, routine: [item('lunch', '12:30', { for_kids: true })] }).slots.find((s) => s.id === 'lunch')?.from, 750);
  assert.equal(plan({ fixed, routine: [item('lunch', '12:30')] }).slots.find((s) => s.id === 'lunch')?.from, 780);
});

test('a routine keeps to its days, and one day can be different', () => {
  const routine = [item('school', '08:30', { days: [1, 2, 3, 4, 5] }), item('bath', '19:00'), item('nap', '13:00')];
  const { slots } = plan({ routine, marks: [mark('bath', { at: '18:00' }), mark('nap', { state: 'skipped' })] });
  assert.deepEqual(times(slots), ['18:00 bath']);
  assert.equal(slots[0].moved, true);
  assert.equal(plan({ day: '2026-12-28', routine }).slots.length, 3);
});

test('tasks go where there is room, with a break in between, and not in the past', () => {
  const routine = [item('lunch', '12:00', { minutes: 60 })];
  const all = plan({ routine, fixed: [event('dentist', '09:15', '10:30')], loose: ['a', 'b', 'c', 'd'].map(task), most: 3 });
  assert.deepEqual(times(all.slots), ['09:15 dentist', '10:30 a', '11:30 b', '12:00 lunch', '13:00 c']);
  assert.deepEqual(all.later.map((l) => l.id), ['d']);
  assert.deepEqual(times(plan({ now: toMinute('16:07'), loose: [task('a')] }).slots), ['16:15 a']);
  assert.equal(plan({ now: toMinute('21:00'), loose: [task('a')] }).later.length, 1);
  assert.deepEqual(times(plan({ loose: [task('a'), task('b')], marks: [mark('a', { at: '18:00' }), mark('b', { state: 'skipped' })] }).slots), ['18:00 a']);
});

test('what a child asked for is on the day once there is a yes', () => {
  const want = (answer: KidWant['answer']): KidWant => ({ id: 'w', child_id: 'c', title: 'Park', picture: 'park', day, answer, at: '15:00', created_at: '' });
  assert.deepEqual(times(plan({ wants: [want('yes')] }).slots), ['15:00 w']);
  assert.equal(plan({ wants: [want('no')] }).slots.length + plan({ wants: [want(null)] }).slots.length, 0);
});

test('parts of the day, free time and busy times', () => {
  assert.deepEqual(['11:59', '12:00', '16:59', '17:00'].map((t) => partOf(toMinute(t))), ['morning', 'afternoon', 'afternoon', 'evening']);
  assert.equal(freeTime([{ from: 600, to: 700 }], 590), '12:00');
  assert.equal(freeTime([], 23 * 60 + 40), '23:00');
  const weekly = { event_date: '2026-12-19', end_date: null, start_time: '10:00:00', end_time: '11:30:00', repeats: 'weekly' as const, repeats_until: null };
  assert.deepEqual(busyOn([weekly], day), [{ from: 600, to: 690 }]);
  assert.deepEqual(busyOn([weekly], '2026-12-27'), []);
});

test('a child hears about the next thing without a video being cut off', () => {
  const teeth: Slot = { id: 't', kind: 'routine', title: 'Brush teeth', from: 1170, to: 1175, done: false };
  const none = new Set<string>();
  assert.equal(headsUp([teeth], 1150, null, none), null);
  assert.equal(headsUp([teeth], 1161, null, none)?.when, 'soon');
  assert.equal(headsUp([teeth], 1170, null, new Set(['t:early']))?.when, 'now');
  // A video that is still going when it starts says so at the beginning, and once more after it.
  assert.equal(headsUp([teeth], 1150, { ends: 1165 }, none), null);
  assert.equal(headsUp([teeth], 1150, { ends: 1175 }, none)?.when, 'after');
  assert.equal(headsUp([teeth], 1172, { ends: 1175 }, new Set(['t:early'])), null);
  assert.equal(headsUp([teeth], 1175, null, new Set(['t:early']))?.when, 'now');
  assert.equal(headsUp([teeth], 1175, null, new Set(['t:now'])), null);
  assert.equal(headsUp([teeth], 1200, null, none), null);
  assert.equal(headsUp([{ ...teeth, done: true }], 1170, null, none), null);
});
