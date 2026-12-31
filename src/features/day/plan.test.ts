import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DayMark, KidWant, RoutineItem } from '../../lib/types.ts';
import { headsUp } from '../kids/heads-up.ts';
import { busyOn, freeTime, hourLater, layoutDay, onlyFor, partOf, placed, planDay, toMinute, toTime, type Fixed, type Loose, type Slot } from './plan.ts';

const item = (id: string, starts: string, more: Partial<RoutineItem> = {}): RoutineItem => ({ id, title: id, picture: null, starts, minutes: 30, days: [1, 2, 3, 4, 5, 6, 7], for_kids: false, child_id: null, ...more });
const event = (id: string, from: string, to: string, shared = true): Fixed => ({ id, title: id, from: toMinute(from), to: toMinute(to), color: '', person: shared ? null : 'me', kind: 'event', shared });
const task = (id: string): Loose => ({ id, title: id, urgency: 'red', person: null, kind: 'task', today: true });
const mark = (item_id: string, more: Partial<DayMark>): DayMark => ({ day: '2026-12-26', item_id, at: null, state: null, ...more });
const day = '2026-12-26'; // a Saturday
const plan = (more: Partial<Parameters<typeof planDay>[0]>) => planDay({ day, fixed: [], routine: [], marks: [], wants: [], loose: [], ...more });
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

test('a to-do is only at a time if someone gave it one, and nobody has to say how long', () => {
  const all = plan({ routine: [item('lunch', '12:00')], loose: ['a', 'b', 'c', 'd'].map(task), marks: [mark('a', { at: '18:00' }), mark('b', { state: 'skipped' }), mark('c', { state: 'today' }), mark('d', { at: '19:00', minutes: 15 })] });
  assert.deepEqual(times(all.slots), ['12:00 lunch', '18:00 a', '19:00 d']);
  assert.deepEqual(all.slots.map((s) => Boolean(s.open)), [false, true, false]);
  assert.deepEqual(all.loose.map((l) => l.id), ['c']);
});

test('something that comes back needs no time either', () => {
  const walk = item('walk', '09:00', { any_time: true });
  const loose: Loose[] = [{ id: 'walk', title: 'walk', person: null, kind: 'routine', today: true }];
  assert.deepEqual([plan({ routine: [walk], loose }).slots.length, plan({ routine: [walk], loose }).loose.length], [0, 1]);
  assert.equal(plan({ routine: [walk], loose, marks: [mark('walk', { state: 'done' })] }).loose.length, 0);
  const at = plan({ routine: [walk], loose, marks: [mark('walk', { at: '15:00' })] });
  assert.deepEqual([times(at.slots), at.loose.length], [['15:00 walk'], 0]);
  assert.equal(plan({ routine: [item('call', '10:00', { open_end: true })] }).slots[0].open, true);
});

test('lunch moves between its own times, and rather not past them', () => {
  const lunch = item('lunch', '12:30', { earliest: '11:00', latest: '14:00' });
  const at = (...busy: Fixed[]) => { const s = plan({ routine: [lunch], fixed: busy }).slots.find((o) => o.id === 'lunch')!; return `${toTime(s.from)}${s.outside ? ' outside' : ''}`; };
  assert.equal(at(), '12:30');
  assert.equal(at(event('dentist', '10:00', '12:00')), '12:30');
  // The dentist takes longer and longer.
  assert.equal(at(event('dentist', '10:00', '13:00')), '13:00');
  assert.equal(at(event('dentist', '10:00', '13:30')), '13:30');
  assert.equal(at(event('dentist', '11:30', '13:45')), '11:00');
  assert.equal(at(event('dentist', '10:00', '14:15')), '14:15 outside');
  // Too far away: it stays, and people work it out.
  assert.equal(at(event('trip', '08:00', '19:00')), '12:30');
});

test('what makes room does not land on the rest of the routine', () => {
  const routine = [item('lunch', '12:00', { earliest: '11:00', latest: '15:00' }), item('nap', '13:00', { minutes: 60 }), item('teeth', '12:40', { minutes: 10 })];
  assert.deepEqual(times(plan({ routine, fixed: [event('dentist', '10:00', '13:00')] }).slots), ['10:00 dentist', '13:00 nap', '14:00 lunch', '14:30 teeth'].sort());
  // The kids' part never depends on what their tablet can't see.
  const kids = [item('snack', '12:00', { for_kids: true }), item('call', '13:00')];
  assert.equal(plan({ routine: kids, fixed: [event('dentist', '11:00', '13:00')] }).slots.find((s) => s.id === 'snack')?.from, toMinute('13:00'));
});

test('one day can take longer, and appointments that meet say so', () => {
  const { slots } = plan({ routine: [item('bath', '19:00')], marks: [mark('bath', { minutes: 90 })], fixed: [event('a', '10:00', '12:00'), event('b', '11:30', '12:30')] });
  assert.equal(slots.find((s) => s.id === 'bath')?.to, toMinute('20:30'));
  assert.deepEqual(slots.filter((s) => s.kind === 'event').map((s) => s.clash), ['b', 'a']);
  const apart = plan({ fixed: [{ ...event('a', '10:00', '12:00'), person: 'me' }, { ...event('b', '11:00', '12:00'), person: 'you' }] }).slots;
  assert.ok(apart.every((s) => !s.clash));
});

test('people see only their own', () => {
  const loose = [{ ...task('mine'), person: 'me' }, { ...task('theirs'), person: 'you' }, task('either')];
  const { slots } = plan({ loose, marks: loose.map((l) => mark(l.id, { at: '09:00' })), fixed: [event('dentist', '09:00', '10:00', false)] });
  assert.deepEqual(onlyFor(slots, 'you').map((s) => s.id), ['theirs']);
  assert.deepEqual(onlyFor([...slots, { kind: 'routine' as const, id: 'lunch', person: null }], 'me').map((s) => s.id).sort(), ['dentist', 'lunch', 'mine']);
  assert.equal(onlyFor(slots, null).length, 4);
});

test('a longer appointment is taller, small things stay readable, and what overlaps stands side by side', () => {
  const block = (from: string, to: string) => ({ from: toMinute(from), to: toMinute(to) });
  const { places, y, height } = layoutDay([block('10:00', '12:00'), block('08:30', '08:35'), block('08:35', '08:40'), block('11:00', '11:30'), block('12:00', '13:00')], 7 * 60, 20 * 60);
  assert.ok(places[0].height > places[4].height * 1.5);
  assert.ok(places.every((p) => p.height >= 39.9));
  assert.ok(places[2].top >= places[1].top + places[1].height - 0.1);
  assert.deepEqual(places.map((p) => [p.column, p.columns]), [[0, 2], [0, 1], [0, 1], [1, 2], [0, 1]]);
  assert.equal(y(20 * 60), height);
  assert.ok(y(9 * 60) > y(8 * 60));
});

test('what a child asked for is on the day once there is a yes', () => {
  const want = (answer: KidWant['answer']): KidWant => ({ id: 'w', child_id: 'c', title: 'Park', picture: 'park', day, answer, at: '15:00', created_at: '' });
  assert.deepEqual(times(plan({ wants: [want('yes')] }).slots), ['15:00 w']);
  assert.equal(plan({ wants: [want('no')] }).slots.length + plan({ wants: [want(null)] }).slots.length, 0);
});

test('an hour later, or as soon as there is room after that', () => {
  const lunch = { from: 720, to: 750 };
  assert.equal(hourLater(lunch, [], 700), 780);
  assert.equal(hourLater(lunch, [], 800), 860);
  // The dentist, and what starts before there is room for all of it.
  assert.equal(hourLater(lunch, [{ from: 860, to: 900 }, { from: 920, to: 960 }], 800), 960);
  assert.equal(hourLater(lunch, [{ from: 890, to: 900 }], 800), 860);
  assert.equal(hourLater(lunch, [{ from: 540, to: 1020 }], 800), 860);
  assert.equal(hourLater(lunch, [{ from: 1400, to: 1440 }], 1345), null);
  assert.equal(hourLater(lunch, [], 23 * 60 + 10), null);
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

test('what has a time stays put, and nothing is planned before the day began', () => {
  const { slots, loose } = plan({ up: 11 * 60, routine: [item('breakfast', '11:10')], loose: [task('call'), task('post')], marks: [mark('call', { at: '09:00' }), mark('post', { at: '15:00' })] });
  assert.deepEqual(slots.map((s) => [s.id, toTime(s.from)]), [['breakfast', '11:10'], ['post', '15:00']]);
  assert.deepEqual(loose.map((l) => l.id), ['call'], 'its time has gone by, so it is for any time today');
  // Up at 9:45 with the dentist at 10: breakfast is after that, and not at 9:30.
  const late = plan({ up: 585, routine: [item('breakfast', '09:55')], fixed: [event('dentist', '10:00', '11:00')] });
  assert.deepEqual(late.slots.map((s) => [s.id, toTime(s.from)]), [['dentist', '10:00'], ['breakfast', '11:00']]);
});
