import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DayMark, Morning, RoutineItem } from '../../lib/types.ts';
import { about, fromWaking, kidsFromWaking, isMorning, fromNow, maybeDone, sinceUp, sleepAtFirst, sleptIn, usuallyUp, upAsUsual, upChoices } from './morning.ts';
import { dailyAtFirst } from './routine.ts';
import { toMinute, toTime } from './plan.ts';

const day = '2026-05-13'; // a Wednesday
const routine: RoutineItem[] = dailyAtFirst.map((r, i) => ({ ...r, id: String(i) }));
const times = (up: number | null, marks: DayMark[] = []) => fromWaking(routine, marks, day, up).map((r) => r.starts.slice(0, 5));
const mark = (item_id: string, more: Partial<DayMark>): DayMark => ({ day, item_id, at: null, minutes: null, state: null, ...more });

test('breakfast comes first, whatever time someone gets up', () => {
  const usual = ['08:00', '08:30', '12:30', '18:00', '19:30', '20:00'];
  assert.deepEqual(times(null), usual);
  assert.deepEqual(times(7 * 60), usual);
  assert.deepEqual(times(8 * 60 + 28), ['08:40', '09:10', ...usual.slice(2)]);
  assert.deepEqual(times(9 * 60), ['09:10', '09:40', ...usual.slice(2)]);
});

test('after a long night the day catches up bit by bit', () => {
  assert.deepEqual(times(12 * 60), ['12:10', '12:40', '14:45', '18:00', '19:30', '20:00']);
});

test('what was done stays part of the row, and what was skipped or moved by someone does not move', () => {
  assert.deepEqual(times(9 * 60, [mark('0', { state: 'done' })]).slice(0, 2), ['09:10', '09:40']);
  assert.deepEqual(times(9 * 60, [mark('0', { state: 'skipped' })]).slice(0, 2), ['08:00', '09:10']);
  assert.deepEqual(times(9 * 60, [mark('0', { at: '10:00' })]).slice(0, 2), ['08:00', '10:30']);
});

test('the times something may move between move along', () => {
  const [breakfast] = fromWaking(routine, [], day, 11 * 60);
  assert.deepEqual([breakfast.starts, breakfast.earliest, breakfast.latest], ['11:10', '10:10', '13:10']);
});

const morning = (on: string, up: string): Morning => ({ day: on, up, felt: null });
test('learns when someone usually gets up, on weekdays and at the weekend', () => {
  assert.equal(usuallyUp([], day), null);
  assert.equal(usuallyUp([], day, sleepAtFirst), 450);
  const known = [morning('2026-05-12', '08:10'), morning('2026-05-11', '08:00'), morning('2026-05-08', '11:00'), morning('2026-05-09', '10:00')];
  assert.equal(usuallyUp(known, day, sleepAtFirst), 490);
  assert.equal(usuallyUp(known, '2026-05-16', sleepAtFirst), 510);
  assert.equal(usuallyUp([...known, morning(day, '05:00')], day), 490);
});

test('asks only about a night that was clearly longer', () => {
  assert.deepEqual([sleptIn(500, null), sleptIn(500, 450), sleptIn(510, 450), sleptIn(400, 450)], [0, 0, 60, 0]);
  assert.deepEqual([60, 90, 120, 155].map(about), ['about 1 hour', 'about 1½ hours', 'about 2 hours', 'about 2½ hours']);
});

test('knows a morning from the middle of the night', () => {
  assert.deepEqual([1, 4, 5, 8, 15, 16].map((h) => isMorning(h * 60, null)), [false, false, true, true, true, false]);
  assert.equal(isMorning(15 * 60, 14 * 60), true);
});

test('the kids go by themselves, the same on every phone', () => {
  const kids = routine.map((r, i) => ({ ...r, for_kids: i === 1 || i === 3 }));
  assert.deepEqual(kidsFromWaking(kids, [], day, 9 * 60).map((r) => r.starts.slice(0, 5)), ['09:10', '18:00']);
});

test('someone who has been up a while says since when with one tap', () => {
  const said = (now: string, usual: string | null) => upChoices(toMinute(now), usual ? toMinute(usual) : null).map(toTime);
  assert.deepEqual(said('11:36', null), ['11:00', '10:30', '10:00', '09:30', '08:30', '07:30']);
  assert.ok(said('11:36', '07:40').includes('07:40') && said('11:36', '07:40').length <= 6);
  // Not before anyone gets up.
  assert.deepEqual(said('05:10', null), ['04:30', '04:00']);
});

test('someone who carries on without saying has the day as usual', () => {
  assert.equal(upAsUsual(700, 460, [], '2026-12-28'), 460);
  assert.equal(upAsUsual(700, null, [], '2026-12-28'), 700);
});

test('someone who was up already is asked about what would have happened by now', () => {
  const asked = (up: number, now: number, marks: DayMark[] = []) => maybeDone(routine, marks, day, up, now).map((r) => r.id);
  assert.deepEqual(asked(7 * 60, 10 * 60), ['0', '1']);
  assert.deepEqual(asked(7 * 60, 10 * 60, [mark('0', { state: 'done' })]), ['1']);
  // Up at nine: breakfast was at nine then, and what comes after it isn't yet.
  assert.deepEqual(asked(9 * 60, 9 * 60 + 20), ['0']);
  assert.deepEqual(asked(7 * 60, 7 * 60 + 30), []);
});

test('up already, but without breakfast: that is next, from now on', () => {
  const next = fromNow([routine[0], routine[1]], day, 11 * 60);
  assert.deepEqual(next, [{ id: '0', at: '11:10' }, { id: '1', at: '11:40' }]);
  // Teeth were brushed before breakfast: that doesn't put them after it.
  const row = times(8 * 60, [mark('0', { at: '11:10' }), mark('1', { state: 'done' })]);
  assert.equal(row[1], '08:40');
  assert.ok(toMinute(row[2]) >= 11 * 60 + 40, 'lunch waits for breakfast');
});

test('a time from before the day began does not count, unless it was done then', () => {
  const marks = [mark('0', { at: '08:00' }), mark('1', { at: '08:30', state: 'done' }), mark('2', { at: '13:00' }), mark('x', { at: '08:00' })];
  assert.deepEqual(sinceUp(marks, routine, 11 * 60).map((m) => m.at), [null, '08:30', '13:00', '08:00']);
  assert.equal(sinceUp(marks, routine, null)[0].at, '08:00');
});
