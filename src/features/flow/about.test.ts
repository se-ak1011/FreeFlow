import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HouseEvent, JournalEntry, KidWish, SplitBill, Task } from '../../lib/types.ts';
import { describe, leadsTo, looksOn, pageAt, spoken } from './about.ts';

const now = '2026-05-10';
const who = { me: 'Alice', partner: 'Ben', page: 'Tasks', clock: '16:20', off: ['the kids'] };
const nameOf = (id: string) => (id === 'a' ? 'You' : 'Ben');
const task = { id: 't', title: 'Post the parcel', assigned_to: 'a', due_on: '2026-05-10', limit_from: '2026-05-07', start_urgency: 'green', created_at: '2026-05-07T09:00:00Z', event: null, steps: [{ id: 'i2', title: 'Buy tape', place: 1, done_at: null }, { id: 'i1', title: 'Find a box', place: 0, done_at: 'x' }] } as unknown as Task;
const settings = (looks?: string[], more = {}) => ({ money: true, business: false, style: looks ? { flow: { looks } } : {}, ...more });

test('private things and the kids stay out until someone says otherwise', () => {
  assert.deepEqual(looksOn(settings()), ['home', 'us', 'money']);
  assert.deepEqual(looksOn(settings(undefined, { money: false, business: true })), ['home', 'us', 'business']);
  assert.deepEqual(looksOn(settings(['me', 'business'])), ['me']);
  assert.deepEqual(looksOn(settings([])), []);
});

test('Flow hears where someone is, what there is and what it may not see', () => {
  const said = describe({ home: { tasks: [task], finished: [], meals: [], fridge: [], busy: [], lists: [], notes: [], events: [], routine: [{ id: 'r', title: 'Lunch', picture: null, starts: '12:30:00', minutes: 30, days: [6, 7], for_kids: true, child_id: null }] } }, who, nameOf, now);
  assert.match(said, /Sunday 10 May 2026|Sunday, 10 May 2026/);
  assert.match(said, /on the page: Tasks/);
  assert.match(said, /may not look at: the kids/);
  assert.match(said, /- \[K1\] Post the parcel, for Alice, due 2026-05-10\. Tasks inside: \[I1\] Find a box \(done\); \[I2\] Buy tape/);
  assert.match(said, /- \[U1\] 12:30 Lunch, on Sat, Sun/);
  assert.match(said, /four months ahead: none/);
  assert.doesNotMatch(said, /== (Kids|Money|Private)/);
});

test('long lists and texts are cut, so there is always room', () => {
  const said = describe({ home: { tasks: Array.from({ length: 60 }, () => ({ ...task, title: 'x'.repeat(500) })), finished: [], meals: [], fridge: [], busy: [], lists: [], notes: [], events: [], routine: [] }, me: { journal: Array.from({ length: 50 }, () => ({ title: '', body: 'y'.repeat(9000), entry_date: now }) as JournalEntry), reflections: [], notes: [], energy: null } }, who, nameOf, now);
  assert.match(said, /and 20 more/);
  assert.ok(said.length < 44_001);
});

test('money and kids are told in the app’s own words', () => {
  const said = describe({
    money: { items: [{ id: 'm', direction: 'out', title: 'Rent', amount: 700, category: 'rent', repeats: 'monthly', starts_on: '2026-01-15', ends_on: null, paid_by: null }], pots: [], businesses: [] },
    kids: { children: [{ id: 'c', name: 'Mia', animal: '', letters: '', age: 'little', backdrop: '', sounds: false, language: 'both' }], jobs: [], wishes: [{ child_id: 'c', title: 'Scooter', cost: null, got_at: null } as KidWish], wants: [], balances: [{ child_id: 'c', points: 12 }] },
  }, who, nameOf, now);
  assert.match(said, /2026-05-15: Rent, £700/);
  assert.match(said, /Mia, 2 to 5 years old, 12 points/);
  assert.match(said, /Scooter, no points chosen yet/);
});

test('an event that repeats is told once, and what was a week ago is still there', () => {
  const event = (more: Partial<HouseEvent>) => ({ id: 'e', title: 'Swimming', event_date: '2026-01-05', end_date: null, start_time: null, end_time: null, repeats: 'once', repeats_until: null, assigned_to: null, place: '', ...more }) as HouseEvent;
  const said = describe({ memory: [{ id: 'm', body: 'Tired after four', created_at: '' }], home: { tasks: [], finished: [], busy: [], meals: [], fridge: [], lists: [], notes: [], routine: [], events: [event({ repeats: 'weekly' }), event({ id: 'f', title: 'Dentist', event_date: '2026-05-05' }), event({ id: 'g', title: 'Old', event_date: '2026-04-05' })] } }, who, nameOf, now);
  assert.equal(said.match(/Swimming/g)?.length, 1);
  assert.match(said, /\[E1\] 2026-05-11: Swimming, repeats weekly/);
  assert.match(said, /\[E2\] 2026-05-05: Dentist/);
  assert.doesNotMatch(said, /Old/);
  assert.match(said, /\[M1\] Tired after four/);
});

test('pages have names, and Flow leads only where someone can go', () => {
  assert.equal(pageAt('/household/tasks'), 'To-do list');
  assert.equal(pageAt('/us/goals/123'), 'Goals');
  assert.equal(pageAt('/'), 'Home');
  assert.equal(leadsTo('tax', '/home', settings()), null);
  assert.equal(leadsTo('money', '/money', settings()), null);
  assert.equal(leadsTo('money', '/home', settings())?.name, 'Money');
});

test('Flow hears what really happened', () => {
  const step = { does: 'add', kind: 'task', title: 'Call', detail: '', table: 'tasks', id: null, values: {}, before: null, now: true, state: 'open' } as const;
  const [{ text }] = spoken([{ from: 'flow', answer: { reply: 'Here you go.', next: [], actions: [], open: null, safety: null }, steps: [step, { ...step, title: 'Bake', state: 'done' }, { ...step, title: 'Cut', state: 'failed' }], lost: 1 }]);
  assert.match(text, /"Call": offered or undone/);
  assert.match(text, /"Bake": added/);
  assert.match(text, /"Cut": this went wrong/);
  assert.match(text, /1 of what you wanted/);
});

test('Flow knows who uses the app alone or with a housemate', () => {
  const solo = describe({ us: { abouts: [], goals: [], checkIns: [], suggestions: [] } }, { ...who, partner: null, kind: 'solo' }, nameOf, now);
  assert.match(solo, /on their own/);
  assert.doesNotMatch(solo, /check-in|== Us|between them/);
  const bill = { id: 'r', title: 'Rent', category: 'home', amount: 900, repeats: 'monthly', starts_on: '2026-05-01', ends_on: null, paid_by: 'a', payer_share: 50, created_at: '2026-04-28T09:00:00Z', dues: [] } as SplitBill;
  const flat = describe({ home: { tasks: [{ ...task, relationship_id: 'mine' }], finished: [], meals: [], fridge: [], busy: [], lists: [], notes: [], events: [], routine: [] }, money: { items: [], pots: [], businesses: [], split: [bill] } }, { ...who, partner: 'Eli', kind: 'housemates', own: 'mine' }, nameOf, now);
  assert.match(flat, /housemate, Eli\. The two are not a couple/);
  assert.match(flat, /Post the parcel, for Alice, only the reader sees it/);
  assert.match(flat, /2026-05-01: Rent, Eli owes Alice £450/);
  assert.equal(leadsTo('bridge', '/home', settings(), false), null);
  assert.equal(leadsTo('goals', '/home', settings(), false)?.name, 'Goals');
});
