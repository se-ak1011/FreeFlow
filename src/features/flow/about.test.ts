import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FlowAnswer, JournalEntry, KidWish, Task } from '../../lib/types.ts';
import { describe, leadsTo, looksOn, offersFrom, pageAt, spoken } from './about.ts';

const now = '2026-05-10';
const who = { me: 'Alice', partner: 'Ben', page: 'Tasks', clock: '16:20', off: ['the kids'] };
const nameOf = (id: string) => (id === 'a' ? 'You' : 'Ben');
const task = { id: 't', title: 'Post the parcel', assigned_to: 'a', due_on: '2026-05-10', limit_from: '2026-05-07', start_urgency: 'green', created_at: '2026-05-07T09:00:00Z', event: null } as Task;
const settings = (looks?: string[], more = {}) => ({ money: true, business: false, style: looks ? { flow: { looks } } : {}, ...more });

test('private things and the kids stay out until someone says otherwise', () => {
  assert.deepEqual(looksOn(settings()), ['home', 'us', 'money']);
  assert.deepEqual(looksOn(settings(undefined, { money: false, business: true })), ['home', 'us', 'business']);
  assert.deepEqual(looksOn(settings(['me', 'business'])), ['me']);
  assert.deepEqual(looksOn(settings([])), []);
});

test('Flow hears where someone is, what there is and what it may not see', () => {
  const said = describe({ home: { tasks: [task], lists: [], notes: [], events: [], routine: [{ id: 'r', title: 'Lunch', picture: null, starts: '12:30:00', minutes: 30, days: [6, 7], for_kids: true, child_id: null }] } }, who, nameOf, now);
  assert.match(said, /Sunday 10 May 2026|Sunday, 10 May 2026/);
  assert.match(said, /on the page: Tasks/);
  assert.match(said, /may not look at: the kids/);
  assert.match(said, /- Post the parcel, for Alice, due 2026-05-10, urgent/);
  assert.match(said, /- 12:30 Lunch, on Sat Sun/);
  assert.match(said, /Events in the next three weeks: none/);
  assert.doesNotMatch(said, /== (Kids|Money|Private)/);
});

test('long lists and texts are cut, so there is always room', () => {
  const said = describe({ home: { tasks: Array.from({ length: 60 }, () => ({ ...task, title: 'x'.repeat(500) })), lists: [], notes: [], events: [], routine: [] }, me: { journal: Array.from({ length: 50 }, () => ({ title: '', body: 'y'.repeat(9000), entry_date: now }) as JournalEntry), reflections: [], notes: [], energy: null } }, who, nameOf, now);
  assert.match(said, /and 20 more/);
  assert.ok(said.length < 44_001);
});

test('money and kids are told in the app’s own words', () => {
  const said = describe({
    money: { items: [{ id: 'm', direction: 'out', title: 'Rent', amount: 700, category: 'rent', repeats: 'monthly', starts_on: '2026-01-15', ends_on: null, paid_by: null }], pots: [], businesses: [] },
    kids: { children: [{ id: 'c', name: 'Mia', animal: '', letters: '', age: 'little', backdrop: '', sounds: false }], jobs: [], wishes: [{ child_id: 'c', title: 'Scooter', cost: null, got_at: null } as KidWish], wants: [], balances: [{ child_id: 'c', points: 12 }] },
  }, who, nameOf, now);
  assert.match(said, /2026-05-15: Rent, £700/);
  assert.match(said, /Mia, 2 to 5 years old, 12 points/);
  assert.match(said, /Scooter, no points chosen yet/);
});

const offer = (more: Partial<FlowAnswer['offers'][number]>): FlowAnswer['offers'][number] => ({ kind: 'task', title: 'Call', day: null, time: null, who: null, ...more });
test('only what can really be added is offered', () => {
  assert.deepEqual(offersFrom([offer({ title: ' Call  mum ', day: '2026-05-12', time: '10:00', who: 'partner' })], true, now), [{ kind: 'task', title: 'Call mum', day: '2026-05-12', time: null, who: 'partner' }]);
  assert.equal(offersFrom([offer({ who: 'partner' })], false, now)[0].who, null);
  assert.deepEqual(offersFrom([offer({ kind: 'event' }), offer({ kind: 'reminder', day: '2026-02-30' }), offer({ day: '2025-01-01' }), offer({ title: ' ' })], true, now), []);
  assert.equal(offersFrom([offer({ kind: 'event', day: now, time: '25:00' })], true, now)[0].time, null);
  assert.equal(offersFrom([offer({ kind: 'event', day: now, time: '09:30' })], true, now)[0].time, '09:30');
});

test('pages have names, and Flow leads only where someone can go', () => {
  assert.equal(pageAt('/household/tasks'), 'Tasks');
  assert.equal(pageAt('/us/goals/123'), 'Goals');
  assert.equal(pageAt('/'), 'Home');
  assert.equal(leadsTo('tax', '/home', settings()), null);
  assert.equal(leadsTo('money', '/money', settings()), null);
  assert.equal(leadsTo('money', '/home', settings())?.name, 'Money');
});

test('Flow hears which offers were taken', () => {
  const answer: FlowAnswer = { reply: 'Here you go.', next: [], offers: [], open: null, safety: null };
  const offers = offersFrom([offer({}), offer({ title: 'Bake' })], true, now);
  assert.match(spoken([{ from: 'flow', answer, offers, added: [1] }])[0].text, /"Call", not added; task "Bake", which they added/);
});
