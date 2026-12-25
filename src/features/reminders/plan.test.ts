import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HouseEvent, HouseholdNote, MoneyItem, Task } from '../../lib/types.ts';
import { remindersFrom, usual, type ReminderSettings } from './plan.ts';

const at = (day: number, h: number, m = 0) => new Date(2027, 0, day, h, m).getTime();
const event = (more: Partial<HouseEvent>): HouseEvent => ({ id: 'e', title: 'Dentist', description: '', event_date: '2027-01-02', start_time: '14:00:00', end_time: null, assigned_to: null, tag_id: null, end_date: null, repeats: 'once', repeats_until: null, place: '', voice_path: null, created_by: null, created_at: '', ...more });
const task = (more: Partial<Task>) => ({ id: 't', title: 'Laundry', assigned_to: null, due_on: '2027-01-02', ...more }) as Task;
const bill = (more: Partial<MoneyItem>) => ({ id: 'm', direction: 'out', title: 'Rent', repeats: 'monthly', starts_on: '2026-01-02', ends_on: null, paid_by: 'you', amount: 900, ...more }) as MoneyItem;
const plan = (data: { events?: HouseEvent[]; tasks?: Task[]; notes?: HouseholdNote[]; money?: MoneyItem[] }, settings: Partial<ReminderSettings> = {}, now = at(1, 9)) =>
  remindersFrom({ events: [], tasks: [], notes: [], money: [], ...data }, 'me', { ...usual, on: true, ...settings }, now);

test('nothing comes until it is switched on, or when there is nothing', () => {
  assert.deepEqual(plan({ events: [event({})] }, { on: false }), []);
  assert.deepEqual(plan({}), []);
});

test('an event reminds before it starts, and the morning sums up the day', () => {
  const list = plan({ events: [event({ place: 'Main Street 4' }), event({ id: 'f', title: 'Holiday', start_time: null })], tasks: [task({})], money: [bill({})] });
  assert.deepEqual(list.slice(0, 2), [
    { id: 'morning:2027-01-02', at: at(2, 8, 30), title: 'Today', body: '14:00 Dentist\nHoliday\nLaundry\nRent', url: '/home' },
    { id: 'event:e:2027-01-02', at: at(2, 13, 30), title: 'Dentist', body: 'At 14:00, in 30 minutes\nMain Street 4', url: '/calendar' },
  ]);
});

test('what is only for the other stays with them', () => {
  assert.deepEqual(plan({ events: [event({ assigned_to: 'you' })], tasks: [task({ assigned_to: 'you' })] }), []);
  assert.equal(plan({ events: [event({ assigned_to: 'me' })] }).length, 2);
});

test('a locked screen can keep it to itself', () => {
  const text = JSON.stringify(plan({ events: [event({ place: 'Main Street 4' })], tasks: [task({})], money: [bill({})] }, { show: false, evening: '19:00', own: { t: { day: '2027-01-01', time: '15:00' } } }));
  for (const word of ['Dentist', 'Main', 'Laundry', 'Rent', '900']) assert.ok(!text.includes(word), word);
  assert.ok(text.includes('1 event, 1 task and 1 payment'));
});

test('one event can differ from the rest', () => {
  const ids = (own: ReminderSettings['own'], more: Partial<HouseEvent> = {}) => plan({ events: [event(more)] }, { morning: null, own }).map((r) => r.at);
  assert.deepEqual(ids({}), [at(2, 13, 30)]);
  assert.deepEqual(ids({ e: { before: null } }), []);
  assert.deepEqual(ids({ e: { before: 1440 } }), [at(1, 14)]);
  assert.deepEqual(ids({}, { start_time: null }), []);
  assert.deepEqual(ids({ e: { before: 1440 } }, { start_time: null }), [at(1, 18)]);
});

test('a task reminds at the moment someone asked for', () => {
  const [r] = plan({ tasks: [task({ due_on: null })] }, { own: { t: { day: '2027-01-01', time: '15:00' } } });
  assert.deepEqual([r.id, r.at, r.title], ['task:t', at(1, 15), 'Laundry']);
  assert.deepEqual(plan({ tasks: [task({ due_on: null })] }, { own: { t: { day: '2027-01-01', time: '08:00' } } }), []);
});

test('a quiet day is quiet, and the day after is not', () => {
  const list = plan({ events: [event({ event_date: '2027-01-01', repeats: 'weekly' })] }, { quiet: '2027-01-01', morning: null });
  assert.equal(list[0].at, at(8, 13, 30));
});

test('no more than an iPhone keeps, soonest first', () => {
  const list = plan({ events: Array.from({ length: 30 }, (_, i) => event({ id: `e${i}`, repeats: 'weekly' })) });
  assert.equal(list.length, 50);
  assert.ok(list.every((r, i) => !i || r.at >= list[i - 1].at));
});
