import assert from 'node:assert/strict';
import { test } from 'node:test';
import { found, leftShort, again, countdown, counted, countUp, daysLabel, inWords, minute, nextRing, plans, pressed, ringing, settle, stop, timeLeft, type Alarm, type Clock, type Timer } from './clock.ts';

const at = (day: number, h: number, m = 0) => new Date(2027, 0, day, h, m).getTime(); // 1 January 2027 is a Friday
const alarm = (more: Partial<Alarm> = {}): Alarm => ({ id: 'A', time: '07:30', label: '', days: [], on: true, next: at(2, 7, 30), snooze: null, ...more });
const timer = (more: Partial<Timer> = {}): Timer => ({ id: 'T', label: 'Pasta', length: 10 * minute, ends: at(1, 12, 10), left: 10 * minute, ...more });
const clock = (alarms: Alarm[] = [], timers: Timer[] = []): Clock => ({ alarms, timers });

test('the next ring is later today, tomorrow or on the next chosen day', () => {
  assert.equal(nextRing('07:30', [], at(1, 6)), at(1, 7, 30));
  assert.equal(nextRing('07:30', [], at(1, 7, 30)), at(2, 7, 30));
  assert.equal(nextRing('07:30', [1, 2, 3, 4, 5], at(1, 8)), at(4, 7, 30));
  assert.equal(nextRing('07:30', [5], at(1, 8)), at(8, 7, 30));
  assert.equal(nextRing('07:30', [7], at(1, 8)), at(3, 7, 30));
});

test('it rings at its time and stops by itself', () => {
  const c = clock([alarm()], [timer()]);
  assert.deepEqual(ringing(c, at(1, 12, 9)), []);
  assert.deepEqual(ringing(c, at(1, 12, 10)).map((r) => r.title), ['Pasta']);
  assert.deepEqual(ringing(c, at(1, 12, 13)), []);
  assert.deepEqual(ringing(c, at(2, 7, 39)).map((r) => r.id), ['A']);
  assert.deepEqual(ringing(clock([alarm({ on: false })]), at(2, 7, 31)), []);
});

test('stopping ends a single alarm and keeps a repeating one', () => {
  const now = at(2, 7, 31);
  const [once] = stop(clock([alarm()]), 'A', now).alarms;
  assert.deepEqual([once.on, once.next], [false, null]);
  const [daily] = stop(clock([alarm({ days: [1, 2, 3, 4, 5, 6, 7] })]), 'A', now).alarms;
  assert.deepEqual([daily.on, daily.next], [true, at(3, 7, 30)]);
  // A press that arrives late doesn't take away tomorrow.
  assert.equal(stop(clock([alarm()]), 'A', at(1, 9)).alarms[0].next, at(2, 7, 30));
  assert.deepEqual(stop(clock([], [timer()]), 'T', now).timers, []);
});

test('snoozing rings again after nine minutes, as often as needed', () => {
  const now = at(2, 7, 31);
  const one = again(clock([alarm()]), 'A', now, 'S1');
  assert.deepEqual(one.alarms[0].snooze, { id: 'S1', at: now + 9 * minute });
  assert.equal(one.alarms[0].on, false);
  const later = now + 9 * minute;
  assert.deepEqual(ringing(one, later).map((r) => r.id), ['S1']);
  const two = again(one, 'S1', later, 'S2');
  assert.equal(two.alarms[0].snooze?.id, 'S2');
  assert.equal(stop(two, 'S2', later + 9 * minute).alarms[0].snooze, null);
});

test('a timer gets five more minutes', () => {
  const now = at(1, 12, 11);
  const [t] = again(clock([], [timer()]), 'T', now, 'x').timers;
  assert.deepEqual([t.ends, t.length], [now + 5 * minute, 5 * minute]);
});

test('what rang unheard is put away', () => {
  const now = at(2, 9);
  assert.equal(settle(clock([alarm()]), now).alarms[0].on, false);
  assert.equal(settle(clock([alarm({ days: [6, 7] })]), now).alarms[0].next, at(3, 7, 30));
  assert.equal(settle(clock([alarm({ on: false, next: null, snooze: { id: 'S', at: at(2, 7, 40) } })]), now).alarms[0].snooze, null);
  assert.equal(settle(clock([alarm()]), at(2, 7, 35)).alarms[0].on, true);
  assert.equal(settle(clock([], [timer()]), now).timers.length, 1);
});

test('the phone only hears about what is still to come', () => {
  const c = clock([alarm(), alarm({ id: 'B', on: false }), alarm({ id: 'C', on: false, next: null, snooze: { id: 'S', at: at(1, 12, 5) } })], [timer(), timer({ id: 'P', ends: null })]);
  assert.deepEqual(plans(c, at(1, 12)).map((p) => p.id), ['A', 'S', 'T']);
  assert.deepEqual(plans(c, at(1, 13)).map((p) => p.id), ['A']);
});

test('times in words', () => {
  assert.deepEqual([countdown(245_000), countdown(3_845_000), countdown(0), countdown(59_100)], ['4:05', '1:04:05', '0:00', '1:00']);
  assert.deepEqual([inWords(440 * minute), inWords(61 * minute), inWords(1000), inWords(1501 * minute)], ['in 7 hours 20 minutes', 'in 1 hour 1 minute', 'in 1 minute', 'in 1 day 1 hour']);
  assert.deepEqual([daysLabel([]), daysLabel([5, 1, 2, 3, 4]), daysLabel([6, 7]), daysLabel([3, 1])], ['Once', 'Weekdays', 'Weekends', 'Mon, Wed']);
});

test('a press on the clock counts, pauses and goes on', () => {
  const start = at(1, 12);
  const first = pressed(null, start);
  assert.equal(countUp(counted(first, start + 65_900)), '1:05');
  const paused = pressed(first, start + 65_900);
  assert.equal(counted(paused, start + 10 * minute), 65_900);
  const on = pressed(paused, start + 10 * minute);
  assert.equal(countUp(counted(on, start + 11 * minute)), '2:05');
  // The phone has nothing to ring for, and stopping an alarm leaves it alone.
  const c = { ...clock([alarm()]), watch: on };
  assert.equal(plans(c, start).length, 1);
  assert.equal(stop(c, 'A', start).watch, on);
  assert.equal(again(c, 'A', start, 'B').watch, on);
  assert.equal(settle(c, start).watch, on);
});

test('a timer that was lost here is found back from what the phone will ring for', () => {
  const now = 1_000_000;
  const back = found([{ id: 'A', title: 'Pizza', at: now + 12 * minute, timer: true }, { id: 'B', title: 'Timer', at: now + minute, timer: true }, { id: 'C', title: 'School run', at: now + minute, timer: false }, { id: 'D', title: 'Over', at: now - 1, timer: true }], now);
  assert.deepEqual(back.map((t) => [t.id, t.label, timeLeft(t, now)]), [['A', 'Pizza', 12 * minute], ['B', '', minute]]);
});

test('what is left is said in minutes, and in seconds only at the end', () => {
  const t = { id: 'A', label: '', length: 2 * 60 * minute, ends: 90 * minute, left: 0 };
  assert.deepEqual([0, 30, 31, 78.5, 89.5, 90, 95].map((m) => leftShort(t, m * minute)), ['1 h 30', '1 h', '59 min', '12 min', '30 s', 'ready', 'ready']);
  assert.equal(leftShort({ ...t, ends: null, left: minute }, 0), 'paused');
});
