import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ready, understand, whenText, type Kind } from './sort.ts';

// A Monday.
const today = '2026-12-28';
const say = (text: string, kind: Kind = 'todo', more: object = {}) => understand(text, { today, now: 11 * 60, aim: { kind }, partner: 'Ben', ...more });
const pick = (u: ReturnType<typeof say>) => [u.kind, u.title, u.day, u.minute];

test('a to-do keeps its words, and its day and time come out of them', () => {
  assert.deepEqual(pick(say('bins out')), ['todo', 'Bins out', null, null]);
  assert.deepEqual(pick(say('Call mum tomorrow at 3')), ['todo', 'Call mum', '2026-12-29', 15 * 60]);
  assert.deepEqual(pick(say('pay rent by friday')), ['todo', 'Pay rent', '2027-01-01', null]);
  assert.deepEqual(pick(say('post parcel 4pm')), ['todo', 'Post parcel', today, 16 * 60]);
  assert.deepEqual(pick(say('post parcel 9:30')), ['todo', 'Post parcel', '2026-12-29', 9 * 60 + 30]);
  assert.deepEqual(pick(say('ring school at 8')), ['todo', 'Ring school', today, 20 * 60]);
  assert.deepEqual(pick(say('tidy in 2 weeks')), ['todo', 'Tidy', '2027-01-11', null]);
  assert.deepEqual(pick(say('water plants on sun')), ['todo', 'Water plants', '2027-01-03', null]);
});
test('words that only look like a day or a time stay', () => {
  assert.equal(say('put on sun cream').title, 'Put on sun cream');
  assert.deepEqual(pick(say('read 20 pages')), ['todo', 'Read 20 pages', null, null]);
  assert.deepEqual(pick(say('take 2 photos')), ['todo', 'Take 2 photos', null, null]);
  assert.deepEqual(pick(say('march for peace')), ['todo', 'March for peace', null, null]);
  assert.deepEqual(pick(say('film 31 feb')).slice(2), [null, null]);
});
test('calling about an occasion is still something to do', () => {
  assert.deepEqual(pick(say('call the vet tomorrow')), ['todo', 'Call the vet', '2026-12-29', null]);
  assert.equal(say('vet tomorrow').kind, 'event');
  assert.equal(say('call the vet', 'todo', { aim: { kind: 'todo', day: today } }).kind, 'todo');
});
test('an occasion with a day is an event', () => {
  assert.deepEqual(pick(say('dentist 12 jan 9:20')), ['event', 'Dentist', '2027-01-12', 9 * 60 + 20]);
  assert.deepEqual(pick(say('Dinner with Alice on Saturday at 7')), ['event', 'Dinner with Alice', '2027-01-02', 19 * 60]);
  assert.equal(say('book the dentist').kind, 'todo');
  assert.deepEqual(pick(say('Beach', 'event')), ['event', 'Beach', today, null]);
});
test('shopping, several at once', () => {
  assert.deepEqual(say('milk, eggs and bread').items, ['Milk', 'Eggs', 'Bread']);
  assert.deepEqual(say('buy candles').items, ['Candles']);
  assert.equal(say('get haircut').kind, 'todo');
  assert.deepEqual(say('mac and cheese', 'buy').items, ['Mac and cheese']);
  assert.deepEqual(say('get milk').items, ['Milk']);
});
test('money', () => {
  const phone = say('phone £9.99 a month');
  assert.deepEqual([phone.kind, phone.title, phone.amount, phone.repeats, phone.direction, phone.day], ['money', 'Phone', 9.99, 'monthly', 'out', today]);
  const pay = say('salary £1,850');
  assert.deepEqual([pay.direction, pay.amount, pay.repeats], ['in', 1850, 'once']);
  assert.equal(ready(say('phone', 'money')), false);
});
test('a timer, a sticky note and a note', () => {
  const eggs = say('timer 10 min eggs');
  assert.deepEqual([eggs.kind, eggs.length, eggs.title], ['timer', 10, 'Eggs']);
  assert.equal(say('set a timer for 1 hour 30 min').length, 90);
  assert.equal(say('25', 'timer').length, 25);
  assert.equal(ready(say('timer')), false);
  assert.deepEqual(pick(say('tell Ben dinner is at 7')).slice(0, 2), ['sticky', 'Dinner is at 7']);
  assert.deepEqual(pick(say('note: the code is on Monday’s letter')).slice(0, 2), ['note', 'The code is on Monday’s letter']);
});
test('around a business everything is about that', () => {
  assert.equal(say('buy wax', 'work').kind, 'work');
  assert.equal(say('buy wax', 'work').title, 'Buy wax');
  assert.equal(say('market on saturday', 'work').kind, 'plan');
  assert.equal(say('sold candles £40', 'work').kind, 'entry');
  assert.equal(say('sold candles £40', 'work').direction, 'in');
});
test('what someone chose, or tapped, counts', () => {
  assert.equal(say('milk', 'todo', { chosen: 'todo' }).kind, 'todo');
  const tapped = understand('bins out', { today, now: 660, aim: { kind: 'todo', day: today, minute: 930 } });
  // Tapping the clock doesn't put a to-do at that time by itself.
  assert.deepEqual([...pick(tapped), tapped.offer], ['todo', 'Bins out', null, null, 930]);
  assert.deepEqual(pick(understand('meeting with school', { today, now: 660, aim: { kind: 'todo', day: today, minute: 930 } })), ['event', 'Meeting with school', today, 930]);
  assert.equal(understand('bins out at 5pm', { today, now: 660, aim: { kind: 'todo', day: today, minute: 930 } }).minute, 1020);
});
test('on a day, or by it', () => {
  const by = (line: string) => { const u = say(line); return [u.title, u.by]; };
  assert.deepEqual(by('laundry friday'), ['Laundry', false]);
  assert.deepEqual(by('send the form by friday'), ['Send the form', true]);
  assert.deepEqual(by('tax return due 31 january'), ['Tax return', true]);
  assert.deepEqual(by('drop by the shop friday'), ['Drop by the shop', false]);
  assert.deepEqual(by('call the bank by friday at 3pm'), ['Call the bank', false]);
});
test('when, in short', () => {
  assert.equal(whenText(today, 930, today), 'Today 15:30');
  assert.equal(whenText('2026-12-29', null, today), 'Tomorrow');
  assert.equal(whenText(null, null, today), 'No date');
});
