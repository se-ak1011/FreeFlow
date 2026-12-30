import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Business, FlowAction, HouseEvent, HouseholdNote, Task } from '../../lib/types.ts';
import { refsOf, stepFrom, type Things } from './steps.ts';

const now = '2026-05-10';
const at = '2026-05-10T10:00:00Z';
const ids = { me: 'a', partner: { id: 'b', name: 'Ben' }, relationshipId: 'rel' };
const event = (more: Partial<HouseEvent>) => ({ id: 'e1', title: 'Dentist', description: '', event_date: '2026-05-12', start_time: '10:15:00', end_time: '11:00:00', end_date: null, repeats: 'once', repeats_until: null, assigned_to: null, ...more }) as HouseEvent;
const business = (id: string, owner_id: string | null) => ({ id, owner_id, name: `Shop ${id}`, business_tasks: [{ id: `todo-${id}`, business_id: id, title: 'Send invoice', description: '', due_on: null, limit_from: null, completed_at: null }] }) as unknown as Business;
const things: Things = {
  home: {
    tasks: [{ id: 't1', title: 'Post the parcel', description: '', assigned_to: 'a', due_on: '2026-05-10', limit_from: '2026-05-07', start_urgency: 'green', steps: [{ id: 'i1', title: 'Find a box', place: 0, done_at: null }] } as unknown as Task],
    lists: [{ id: 'l1', name: 'Food', shopping_items: [{ id: 's0', list_id: 'l1', name: 'Eggs', quantity: '', purchased_at: at }, { id: 's1', list_id: 'l1', name: 'Milk', quantity: '2', purchased_at: null }] }, { id: 'l2', name: 'Garden', shopping_items: [] }],
    notes: [{ id: 'n1', kind: 'reminder', title: 'Bins', body: '', remind_on: '2026-05-11', done_at: null } as HouseholdNote],
    events: [event({}), event({ id: 'e2', title: 'Swimming', repeats: 'weekly', event_date: '2026-01-05' }), event({ id: 'e3', title: 'Trip', start_time: null, end_time: null, end_date: '2026-05-14' })],
    routine: [{ id: 'r1', title: 'Lunch', picture: null, starts: '12:30:00', minutes: 30, days: [1, 2, 3, 4, 5, 6, 7], for_kids: true, child_id: null }],
    meals: [{ id: 'd1', day: '2026-05-11', meal: 'dinner', title: 'Curry', ingredients: ['Rice'], notes: '', easy: false, shopped: true, cook_id: null }, { id: 'd0', day: '2026-05-01', meal: 'dinner', title: 'Soup', ingredients: [], notes: '', easy: false, shopped: false, cook_id: null }],
  },
  business: { businesses: [business('x', 'b'), business('y', 'a')], me: 'a' },
  memory: [{ id: 'm1', body: 'Tired after four', created_at: '' }],
};
const refs = refsOf(things, now);
const action = (more: Partial<FlowAction>): FlowAction => ({ does: 'add', kind: 'task', ref: null, title: null, details: null, day: null, time: null, until: null, days: null, who: null, repeats: null, urgency: null, clear: [], meal: null, items: [], easy: null, sure: true, ...more });
const step = (more: Partial<FlowAction>, own = ids, from = refs) => stepFrom(action(more), from, own, now, at);

test('everything Flow may change has a name, and a partner’s business has none', () => {
  assert.deepEqual([...refs].map(([ref, t]) => `${ref} ${t.row.id}`), ['K1 t1', 'I1 i1', 'E1 e1', 'E2 e2', 'E3 e3', 'L1 l1', 'L2 l2', 'S1 s1', 'R1 n1', 'U1 r1', 'D1 d1', 'P1 y', 'B1 todo-y', 'M1 m1']);
});

test('new things have what they need, or are not made', () => {
  assert.deepEqual(step({ title: ' Call  mum ', day: '2026-05-12', who: 'partner' })?.values, { relationship_id: 'rel', title: 'Call mum', description: '', assigned_to: 'b', start_urgency: 'green', due_on: '2026-05-12', limit_from: now });
  // Nobody has to say when.
  assert.equal(step({ title: 'Call' })?.values.due_on, null);
  assert.equal(step({ title: 'Call', clear: ['day'] })?.values.due_on, null);
  assert.equal(step({ title: 'Call', who: 'partner' }, { ...ids, partner: null as never })?.values.assigned_to, null);
  for (const bad of [{ title: ' ' }, { title: 'x', day: '2026-02-30' }, { title: 'x', day: '2025-01-01' }, { kind: 'event' as const, title: 'x' }, { kind: 'reminder' as const, title: 'x' }]) assert.equal(step(bad), null);
  const coffee = step({ kind: 'event', title: 'Coffee', day: '2026-05-11', time: '11:30', until: '10:00', repeats: 'weekly' });
  assert.deepEqual([coffee?.values.start_time, coffee?.values.end_time, coffee?.values.repeats, coffee?.detail], ['11:30', null, 'weekly', 'Event, tomorrow, 11:30, every week']);
  assert.equal(step({ kind: 'event', title: 'x', day: now, time: '25:00' })?.values.start_time, null);
  assert.deepEqual(step({ kind: 'routine', title: 'Walk', time: '08:00', until: '08:45', days: [3, 1, 3] })?.values, { relationship_id: 'rel', title: 'Walk', starts: '08:00', minutes: 45, any_time: false, open_end: false, days: [1, 3], for_kids: false });
  const water = step({ kind: 'routine', title: 'Water' });
  assert.deepEqual([water?.values.any_time, water?.values.open_end, water?.detail], [true, true, 'Routine, any time, every day']);
});

test('a to-do is green until someone says otherwise, whatever its day', () => {
  const colour = (more: Partial<FlowAction>) => step({ title: 'x', ...more })?.values.start_urgency;
  assert.deepEqual([colour({}), colour({ day: now }), colour({ day: now, urgency: 'red' }), colour({ kind: 'todo', day: now }), colour({ kind: 'todo', urgency: 'orange' })], ['green', 'green', 'red', 'green', 'orange']);
  // Another day leaves the colour alone.
  const red = refsOf({ home: { ...things.home!, tasks: [{ ...things.home!.tasks[0], start_urgency: 'red' }] } }, now);
  assert.equal('start_urgency' in step({ does: 'change', ref: 'K1', title: null, day: '2026-06-10' }, ids, red)!.values, false);
  assert.equal(step({ does: 'change', ref: 'K1', title: null, urgency: 'orange' }, ids, red)?.values.start_urgency, 'orange');
});

test('meals are planned, changed and put back whole', () => {
  const stew = step({ kind: 'meal', title: 'Stew', day: '2026-05-12', items: ['Carrots', 'carrots', '2 potatoes'], easy: true, who: 'partner' });
  assert.deepEqual([stew?.values, stew?.detail], [{ relationship_id: 'rel', day: '2026-05-12', meal: 'dinner', title: 'Stew', notes: '', ingredients: ['Carrots', '2 potatoes'], easy: true, cook_id: 'b' }, 'Meal, Tue 12 May, dinner, easy, Ben cooks']);
  assert.equal(step({ kind: 'meal', title: 'Stew' }), null);
  assert.deepEqual(step({ does: 'change', kind: 'meal', ref: 'D1', day: '2026-05-13' })?.values, { day: '2026-05-13' });
  assert.deepEqual(step({ does: 'change', kind: 'meal', ref: 'D1', title: 'Pizza', items: ['Flour'] })?.values, { title: 'Pizza', ingredients: ['Flour'], shopped: false });
  const gone = step({ does: 'remove', kind: 'meal', ref: 'D1' });
  assert.deepEqual([gone?.now, gone?.before?.title, gone?.before?.shopped], [true, 'Curry', true]);
});

test('things go on the right list or business', () => {
  assert.equal(step({ kind: 'shopping', title: 'Seeds', ref: 'L2' })?.values.list_id, 'l2');
  assert.equal(step({ kind: 'shopping', title: 'Bread' })?.values.list_id, 'l1');
  assert.equal(step({ kind: 'shopping', title: 'Bread' }, ids, refsOf({}))?.values.list_id, null);
  assert.equal(step({ kind: 'todo', title: 'Ring the printer' })?.values.business_id, 'y');
  assert.equal(step({ kind: 'todo', title: 'x' }, ids, refsOf({ business: { businesses: [business('y', 'a'), business('z', null)], me: 'a' } })), null);
});

test('a change holds only what is different, and how it was', () => {
  const moved = step({ does: 'change', ref: 'K1', title: 'Post the parcel', day: '2026-05-14', who: 'reader' });
  assert.deepEqual([moved?.values, moved?.before], [{ due_on: '2026-05-14', limit_from: '2026-05-14' }, { due_on: '2026-05-10', limit_from: '2026-05-07' }]);
  assert.deepEqual(step({ does: 'change', ref: 'K1', clear: ['day'], who: 'both' })?.values, { due_on: null, limit_from: null, assigned_to: null });
  assert.equal(step({ does: 'change', ref: 'K1', title: 'Post the parcel' }), null);
  assert.equal(step({ does: 'change', ref: 'K9', title: 'x' }), null);
  assert.equal(step({ does: 'change', ref: 'L1', title: 'x' }), null);
  assert.deepEqual(step({ does: 'change', kind: 'shopping', ref: 'S1', title: 'Oat milk' })?.values, { name: 'Oat milk' });
});

test('an event keeps its length when it moves', () => {
  assert.deepEqual(step({ does: 'change', kind: 'event', ref: 'E1', day: '2026-05-14', time: '14:00' })?.values, { event_date: '2026-05-14', start_time: '14:00', end_time: '14:45' });
  assert.deepEqual(step({ does: 'change', kind: 'event', ref: 'E1', time: '23:30' })?.values, { start_time: '23:30', end_time: null });
  assert.equal(step({ does: 'change', kind: 'event', ref: 'E1', time: '10:15' }), null);
  assert.deepEqual(step({ does: 'change', kind: 'event', ref: 'E1', clear: ['time'] })?.values, { start_time: null, end_time: null });
  assert.deepEqual(step({ does: 'change', kind: 'event', ref: 'E3', day: '2026-05-20' })?.values, { event_date: '2026-05-20', end_date: '2026-05-22' });
});

test('one time of something that repeats is never moved', () => {
  assert.equal(step({ does: 'change', kind: 'event', ref: 'E2', day: '2026-05-14' }), null);
  assert.equal('event_date' in step({ does: 'change', kind: 'event', ref: 'E2', day: '2026-05-14', time: '18:00' })!.values, false);
});

test('ticking off says who did it', () => {
  assert.equal(step({ does: 'done', ref: 'K1' })?.values.completed_by, 'a');
  assert.equal(step({ does: 'done', ref: 'K1', who: 'partner' })?.values.completed_by, 'b');
  assert.equal(step({ does: 'done', ref: 'K1', who: 'both' })?.values.completed_by, null);
  assert.deepEqual(step({ does: 'done', kind: 'shopping', ref: 'S1' })?.values, { purchased_at: at });
  assert.equal(step({ does: 'done', kind: 'event', ref: 'E1' }), null);
});

test('only what was asked for and can be undone happens by itself', () => {
  assert.equal(step({ title: 'x' })?.now, true);
  assert.equal(step({ title: 'x', sure: false })?.now, false);
  assert.equal(step({ does: 'remove', ref: 'K1' })?.now, false);
  assert.equal(step({ does: 'remove', kind: 'event', ref: 'E1' })?.now, false);
  assert.deepEqual(step({ does: 'remove', kind: 'memory', ref: 'M1' })?.before, { body: 'Tired after four' });
  assert.equal(step({ does: 'remove', kind: 'shopping', ref: 'S1' })?.now, true);
});

test('a to-do can come with tasks inside, and get more later', () => {
  const sell = step({ title: 'Sell the car', items: ['Look at the paperwork', ' ', 'Message the buyer'] });
  assert.deepEqual([sell?.inside, sell?.detail], [{ titles: ['Look at the paperwork', 'Message the buyer'], from: 0 }, 'To-do, with 2 tasks inside']);
  assert.equal(step({ title: 'Call mum' })?.inside, undefined);
  const more = step({ does: 'change', ref: 'K1', items: ['Buy tape'] });
  assert.deepEqual([more?.inside, more?.values, more?.title], [{ titles: ['Buy tape'], from: 1 }, {}, 'Post the parcel']);
  const one = step({ kind: 'step', ref: 'K1', title: 'Buy tape' });
  assert.deepEqual([one?.inside, one?.id, one?.detail], [{ titles: ['Buy tape'], from: 1 }, 't1', 'Task, in “Post the parcel”']);
  assert.equal(step({ kind: 'step', title: 'Buy tape' }), null);
});

test('tasks inside are ticked, renamed and put back', () => {
  assert.deepEqual(step({ does: 'done', kind: 'step', ref: 'I1' })?.values, { done_at: at });
  assert.deepEqual(step({ does: 'change', kind: 'step', ref: 'I1', title: 'Find a big box' })?.values, { title: 'Find a big box' });
  assert.deepEqual(step({ does: 'remove', kind: 'step', ref: 'I1', sure: true })?.before, { relationship_id: 'rel', task_id: 't1', title: 'Find a box', place: 0, done_at: null });
});

test('a suggestion goes to the other person, if there is one', () => {
  const date = step({ kind: 'suggestion', title: 'Date night', day: now, time: '20:00', details: 'My treat' });
  assert.deepEqual([date?.table, date?.values, date?.detail], ['suggestions', { relationship_id: 'rel', title: 'Date night', note: 'My treat', day: now, starts: '20:00' }, 'Suggestion, to Ben, tonight, 20:00']);
  assert.equal(step({ kind: 'suggestion', title: 'Date night' })?.values.day, null);
  assert.equal(step({ kind: 'suggestion', title: 'Date night' }, { ...ids, partner: null as never }), null);
});

test('what a housemate only sees themselves goes in their own space', () => {
  const flat = { ...ids, partner: { id: 'b', name: 'Eli' }, own: 'mine', couple: false };
  const put = (more: Partial<FlowAction>) => { const s = step({ title: 'x', day: '2026-05-12', ...more }, flat); return [s?.values.relationship_id, s?.values.assigned_to]; };
  assert.deepEqual(put({}), ['rel', null]);
  assert.deepEqual(put({ who: 'reader' }), ['mine', null]);
  assert.deepEqual(put({ who: 'partner' }), ['rel', 'b']);
  assert.deepEqual(put({ kind: 'event' }), ['mine', null]);
  assert.deepEqual(put({ kind: 'event', who: 'both' }), ['rel', null]);
  assert.deepEqual(put({ kind: 'event', who: 'partner' }), ['rel', 'b']);
  assert.equal(put({ kind: 'routine', time: '08:00' })[0], 'mine');
  assert.equal(put({ kind: 'shopping' })[0], 'rel');
  assert.match(step({ title: 'x', kind: 'event', day: '2026-05-12' }, flat)!.detail, /only you see it/);
  assert.equal(step({ kind: 'suggestion', title: 'Date night' }, flat), null);
  // Their own to-do can't be given to the other.
  const own = refsOf({ home: { ...things.home!, tasks: [{ ...things.home!.tasks[0], relationship_id: 'mine' }] } }, now);
  assert.equal(step({ does: 'change', ref: 'K1', who: 'partner' }, flat, own), null);
  assert.equal(step({ does: 'done', ref: 'K1', who: 'partner' }, flat, own)?.values.completed_by, 'a');
});

test('something for tonight is gone when it is missed', () => {
  const tonight = step({ title: 'Bath', day: now, let_go: true });
  assert.deepEqual([tonight?.values.let_go, tonight?.detail], [true, 'To-do, only today']);
  assert.equal(step({ title: 'Bath', clear: ['day'], let_go: true })?.values.let_go, undefined);
  assert.equal(step({ does: 'change', ref: 'K1', let_go: true })?.values.let_go, true);
});

test('a to-do for the reader stays with the reader, and is shared again when it is for both', () => {
  const meds = step({ title: 'Take my meds', who: 'reader' })!;
  assert.equal(meds.values.private_to, 'a');
  assert.match(meds.detail, /only you see it/);
  assert.equal(step({ title: 'Bath', who: 'both' })!.values.private_to, undefined);
  const task = (more: Partial<Task>) => refsOf({ home: { ...things.home!, tasks: [{ ...things.home!.tasks[0], ...more }] } }, now);
  const change = (who: FlowAction['who'], more: Partial<Task>) => step({ does: 'change', ref: 'K1', who }, ids, task(more))!.values;
  assert.deepEqual(change('both', { private_to: 'a', created_by: 'a' }), { assigned_to: null, private_to: null });
  assert.deepEqual(change('reader', { assigned_to: null, created_by: 'a' }), { assigned_to: 'a', private_to: 'a' });
  // What the partner wrote down stays with both.
  assert.deepEqual(change('reader', { assigned_to: null, created_by: 'b' }), { assigned_to: 'a' });
});
