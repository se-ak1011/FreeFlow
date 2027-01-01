import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Slot } from '../day/plan.ts';
import { after, at, bitsOf, freeTimes, isQuestion, pieceOf, ringsOf, rowsOf, type Bit } from './days.ts';
import { angleTo, apart, between, inFront, join, minuteAt, minuteFrom, nearest, only, partAt, placed, quietSpot, radiusOf, settledGroups, shades, silk } from './round.ts';

const people = { me: 'a', partner: 'b', kids: true };
const slot = (title: string, from: number, to: number, more: Partial<Slot> = {}): Slot => ({ id: title, title, from, to, kind: 'task', done: false, ...more });
const order = ['kids', 'partner', 'me'];

test('a finger on the clock is a time, close to the one it was', () => {
  assert.equal(minuteAt(90, 200), 180);
  assert.equal(minuteAt(90, 1000), 900);
  assert.equal(minuteAt(91, 1500), 1620);
  assert.equal(minuteFrom(90, 200), 900);
  assert.equal(minuteFrom(90, 100), 180);
  assert.equal(Math.round(angleTo({ x: 0, y: 0 }, 5, 0)), 90);
  assert.equal(between(350, 10), 20);
  assert.equal(partAt(359.9, 7), 6);
});

test('rings come apart and go together, and nobody gets lost', () => {
  const all = [order];
  const alone = apart(all, 'me', order);
  assert.deepEqual(alone, [['me'], ['kids', 'partner']]);
  assert.deepEqual(join(alone, 'partner', alone[0], order), [['partner', 'me'], ['kids']]);
  assert.deepEqual(join(alone, 'me', alone[1], order), [order]);
  assert.deepEqual(inFront(alone, alone[1]), [['kids', 'partner'], ['me']]);
  assert.deepEqual(only(['me', 'partner'], order), [['partner', 'me'], ['kids']]);
  assert.deepEqual(only(order, order), [order]);
  assert.deepEqual(settledGroups(undefined, order), [order]);
  // Someone without a partner any more, and with a child since.
  assert.deepEqual(settledGroups([['partner'], ['me']], ['kids', 'me']), [['kids', 'me']]);
});

test('the clocks stay on the page and off each other', () => {
  for (const [w, h] of [[340, 300], [360, 340], [390, 360], [430, 370]]) for (const groups of [[order], [['me'], ['kids', 'partner']], [['me'], ['kids'], ['partner']], [['kids', 'partner'], ['me']]]) {
    const spots = placed(groups, w, h);
    for (const s of spots) assert.ok(s.x - s.r > 0 && s.x + s.r < w && s.y - s.r > 0 && s.y + s.r < h, `${w} ${groups.length}`);
    spots.forEach((s, i) => spots.slice(i + 1).forEach((o) => assert.ok(Math.hypot(s.x - o.x, s.y - o.y) > s.r + o.r, `${w}x${h} ${JSON.stringify(spots)}`)));
  }
  assert.equal(radiusOf(order, 2, 137, true), 137);
  assert.equal(radiusOf(order, 0, 137, true), 87);
  assert.equal(nearest([5, 9, 2], (v) => Math.abs(v - 8)), 9);
});

test('silk has its shades, and is finished', () => {
  for (const list of [silk(100, 120, true, 1), silk(40, 50, false, 2), silk(100, 120, true, 1, 350, 380), silk(100, 120, true, 1, 20, 23)]) {
    assert.equal(list.length, shades);
    for (const d of list) { assert.match(d, /^M/); assert.doesNotMatch(d, /NaN|undefined/); }
  }
});

test('a name sits where nothing is going on', () => {
  assert.equal(quietSpot([]), 6);
  assert.equal(quietSpot([[170, 190]]), 12);
  assert.equal(quietSpot([[350, 370], [170, 190]]), 1);
});

test('everything is on the right rings', () => {
  assert.deepEqual(ringsOf(slot('Washing', 0, 9), people), ['partner', 'me']);
  assert.deepEqual(ringsOf(slot('Washing', 0, 9, { person: 'b' }), people), ['partner']);
  assert.deepEqual(ringsOf(slot('Market', 0, 9, { kind: 'event' }), people), ['kids', 'partner', 'me']);
  assert.deepEqual(ringsOf(slot('Date night', 0, 9, { kind: 'event' }), people), ['partner', 'me']);
  assert.deepEqual(ringsOf(slot('Dinner: soup', 0, 9, { kind: 'routine' }), people), ['kids', 'partner', 'me']);
  assert.deepEqual(ringsOf(slot('Bins', 0, 9, { kind: 'routine' }), people), ['partner', 'me']);
  assert.deepEqual(ringsOf(slot('Bath', 0, 9, { kind: 'routine', forKids: true }), people), ['kids']);
  assert.deepEqual(ringsOf(slot('Invoice', 0, 9, { kind: 'todo', person: 'a' }), people), ['me']);
  assert.deepEqual(ringsOf(slot('Market', 0, 9, { kind: 'event' }), { me: 'a', partner: null, kids: false }), ['me']);
});

test('whoever does something with a child is busy with it too', () => {
  const bed = slot('Bedtime', 1240, 1260, { kind: 'routine', forKids: true, done: true });
  assert.deepEqual(ringsOf({ ...bed, title: 'Lunch' }, people), ['kids', 'partner', 'me']);
  const [b] = bitsOf([bed], 0, people, { me: ['Bedtime'] });
  assert.deepEqual([b.rings, b.done, b.still], [['kids', 'me'], undefined, undefined]);
  assert.equal(bitsOf([bed], 0, people)[0].done, true);
  assert.deepEqual(bitsOf([bed], 1, people, { me: ['Bedtime'] })[0].rings, ['kids']);
});

test('free is when nobody has anything on, by day, and a nap leaves room', () => {
  const bits: Bit[] = [
    { id: '1', title: 'Cook', from: 1000, to: 1030, rings: ['me'] }, { id: '2', title: 'Nap', from: 870, to: 990, rings: ['kids'], still: true },
    { id: '3', title: 'Bath', from: 1100, to: 1130, rings: ['kids'] }, { id: '4', title: 'Talk', from: 1200, to: 1215, rings: ['me', 'partner'], asks: true },
  ];
  assert.deepEqual(freeTimes(bits, ['me'], 900, 1440), [[900, 1000], [1030, 1320]]);
  assert.deepEqual(freeTimes(bits, order, 900, 1440 + 600), [[900, 1000], [1030, 1100], [1130, 1320], [1920, 2040]]);
  assert.equal(at(bits, 'me', 1010)?.title, 'Cook');
  assert.equal(at(bits, 'me', 1205), undefined);
  assert.equal(after(bits, ['me', 'kids'], 1010)?.title, 'Bath');
});

test('the clock shows a little less than twelve hours', () => {
  const [b] = bitsOf([slot('Work', 540, 1500)], 0, people);
  const piece = pieceOf(b, 1000);
  assert.ok(piece.to - piece.from <= 345);
  const [late] = bitsOf([slot('Call', 1620 - 1440, 200)], 1, people);
  assert.equal(pieceOf(late, 1000).at, 90);
});

test('the list runs along with the clock', () => {
  const bits = [...bitsOf([slot('Cook', 1000, 1030, { person: 'a' }), slot('Sport', 1060, 1120, { person: 'b' })], 0, people), ...bitsOf([slot('Market', 600, 690, { kind: 'event' })], 1, people)];
  const rows = rowsOf(bits, ['me'], 960, [{ id: 'x', title: 'Call' }], 0);
  assert.deepEqual(rows.map((r) => (r.is === 'bit' ? r.bit.title : r.is === 'free' ? `free ${r.fits?.title ?? ''}` : r.is)), ['now', 'free Call', 'Cook', 'free ', 'day', 'free ', 'Market', 'free ']);
  let last = -1;
  for (const r of rows) { assert.ok(r.at >= last, r.key); last = r.at; }
  assert.equal(rowsOf([], ['me'], 960, [], 3).some((r) => r.is === 'now'), false);
});

test('a question goes to Flow, and the rest is written down', () => {
  for (const q of ['when are we free?', 'What can we spend', 'I’m so tired', 'move dinner to 7']) assert.ok(isQuestion(q), q);
  for (const t of ['call the dentist at 10 tomorrow', 'milk', 'bins out', 'whatsapp Alice']) assert.ok(!isQuestion(t), t);
});
