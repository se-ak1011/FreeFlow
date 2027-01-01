import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Business, HouseEvent, HouseholdNote, MoneyItem, Task } from '../../lib/types.ts';
import { quietUntil, remindersFrom, usual, type ReminderSettings } from './plan.ts';

const at = (day: number, h: number, m = 0) => new Date(2027, 0, day, h, m).getTime();
const event = (more: Partial<HouseEvent>): HouseEvent => ({ id: 'e', title: 'Dentist', description: '', event_date: '2027-01-02', start_time: '14:00:00', end_time: null, assigned_to: null, tag_id: null, end_date: null, repeats: 'once', repeats_until: null, place: '', voice_path: null, created_by: null, created_at: '', ...more });
const task = (more: Partial<Task>) => ({ id: 't', title: 'Laundry', assigned_to: null, due_on: '2027-01-02', ...more }) as Task;
const bill = (more: Partial<MoneyItem>) => ({ id: 'm', direction: 'out', title: 'Rent', repeats: 'monthly', starts_on: '2026-01-02', ends_on: null, paid_by: 'you', amount: 900, ...more }) as MoneyItem;
const plan = (data: { events?: HouseEvent[]; tasks?: Task[]; notes?: HouseholdNote[]; money?: MoneyItem[]; businesses?: Business[] }, settings: Partial<ReminderSettings> = {}, now = at(1, 9)) =>
  remindersFrom({ events: [], tasks: [], notes: [], money: [], ...data }, 'me', { ...usual, on: true, ...settings }, now);

test('nothing comes until it is switched on, or when there is nothing', () => {
  assert.deepEqual(plan({ events: [event({})] }, { on: false }), []);
  assert.deepEqual(plan({}), []);
});

test('an event reminds before it starts, and the morning sums up the day', () => {
  const list = plan({ events: [event({ place: 'Main Street 4' }), event({ id: 'f', title: 'Holiday', start_time: null })], tasks: [task({})], money: [bill({})] });
  assert.deepEqual(list.slice(0, 2), [
    { id: 'morning:2027-01-02', at: at(2, 8, 30), title: 'Today', body: '14:00 Dentist\nHoliday\nLaundry\nRent', url: '/home' },
    { id: 'event:e:2027-01-02:30', at: at(2, 13, 30), title: 'Dentist', body: 'At 14:00, in 30 minutes\nMain Street 4', url: '/calendar' },
  ]);
});

test('what is only for the other stays with them', () => {
  assert.deepEqual(plan({ events: [event({ assigned_to: 'you' })], tasks: [task({ assigned_to: 'you' })] }), []);
  assert.equal(plan({ events: [event({ assigned_to: 'me' })] }).length, 2);
});

test('a locked screen can keep it to itself', () => {
  const text = JSON.stringify(plan({ events: [event({ place: 'Main Street 4' })], tasks: [task({})], money: [bill({})] }, { show: false, evening: '19:00', own: { t: { day: '2027-01-01', time: '15:00' } } }));
  for (const word of ['Dentist', 'Main', 'Laundry', 'Rent', '900']) assert.ok(!text.includes(word), word);
  assert.ok(text.includes('1 event, 1 to-do and 1 payment'));
});

test('one event can differ from the rest', () => {
  const ids = (own: ReminderSettings['own'], more: Partial<HouseEvent> = {}) => plan({ events: [event(more)] }, { morning: null, own }).map((r) => r.at);
  assert.deepEqual(ids({}), [at(2, 13, 30)]);
  assert.deepEqual(ids({ e: { before: [] } }), []);
  assert.deepEqual(ids({ e: { before: [1440] } }), [at(1, 18)]);
  assert.deepEqual(ids({}, { start_time: null }), []);
  assert.deepEqual(ids({ e: { before: [1440] } }, { start_time: null }), [at(1, 18)]);
});

test('an event can remind days before, more than once, with what is still to do for it', () => {
  const dinner = event({ id: 'v', title: 'Valentine’s', event_date: '2027-02-14', start_time: '19:30:00' });
  const book = task({ title: 'Book dinner', due_on: null, event_id: 'v' });
  const list = plan({ events: [dinner], tasks: [book] }, { morning: null, own: { v: { before: [60, 7 * 1440, 3 * 1440, 1440] } } }, new Date(2027, 1, 1).getTime());
  const on = (day: number, h: number, m = 0) => new Date(2027, 1, day, h, m).getTime();
  assert.deepEqual(list.map((r) => [r.at, r.body.split('\n')[0]]), [
    [on(7, 18), 'In a week, Sun 14 Feb at 19:30'], [on(11, 18), 'In 3 days, Sun 14 Feb at 19:30'], [on(13, 18), 'Tomorrow at 19:30'], [on(14, 18, 30), 'At 19:30, in 1 hour'],
  ]);
  assert.equal(list[0].body.split('\n')[1], 'Still to do: Book dinner');
  // A birthday has no time: of the usual ones only the days count.
  const birthday = event({ start_time: null, event_date: '1990-02-20', repeats: 'yearly' });
  assert.deepEqual(plan({ events: [birthday] }, { morning: null, before: [30, 7 * 1440] }, on(1, 9)).map((r) => r.at), [on(13, 18)]);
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

const business = (id: string, more: Partial<Business> = {}) => ({ id, name: id, stage: 'running', business_tasks: [], business_events: [], ...more }) as unknown as Business;
const todo = (id: string, due_on: string | null, limit_from: string | null = null, business_id = 'Candles') => ({ id,  business_id, title: id, description: '', due_on, limit_from, start_urgency: 'green' as const, completed_at: null, event_id: null, event: null });
const fair = { id: 'f', business_id: 'Candles', title: 'Fair', description: '', event_date: '2027-01-03', start_time: '10:00:00', end_time: null, end_date: null, repeats: 'once' as const, repeats_until: null, place: '' };

test('a business reminds too: of what it planned, and of what is for that day', () => {
  const candles = business('Candles', { business_tasks: [todo('Pay the stall', '2027-01-02'), todo('Website', '2027-01-14', '2026-10-15')], business_events: [fair] });
  assert.deepEqual(plan({ businesses: [candles] }).map((r) => [r.at, r.title, r.body, r.url]), [
    [at(2, 8, 30), 'Today', 'Pay the stall', '/home'],
    [at(3, 8, 30), 'Today', '10:00 Fair', '/home'],
    [at(3, 9, 30), 'Fair', 'At 10:00, in 30 minutes', '/business/calendar'],
    [at(14, 8, 30), 'Today', 'Website', '/home'],
  ]);
  assert.match(plan({ businesses: [candles, business('Prints')] })[0].body, /^Candles: Pay the stall$/);
  assert.deepEqual(plan({ businesses: [candles] }, { business: false }), []);
  assert.deepEqual(plan({ businesses: [{ ...candles, stage: 'paused' }] }), []);
  // One you asked for yourself always comes.
  assert.deepEqual(plan({ businesses: [candles] }, { business: false, own: { Website: { day: '2027-01-01', time: '15:00' } } }).map((r) => [r.title, r.url]), [['Website', '/business']]);
});

test('says when it is time for bed, also without the other reminders', () => {
  const sleep = { week: { bed: '23:00', up: '07:00' }, end: { bed: '00:30', up: '09:00' } };
  const now = new Date(2027, 0, 7, 12).getTime(); // a Thursday
  const list = remindersFrom({ events: [], tasks: [], notes: [], money: [], sleep }, 'me', { ...usual, bed: true }, now);
  assert.equal(list.length, 14);
  assert.deepEqual(list.slice(0, 2).map((r) => new Date(r.at).toString().slice(0, 21)), ['Thu Jan 07 2027 22:30', 'Sat Jan 09 2027 00:00']);
  assert.deepEqual(remindersFrom({ events: [], tasks: [], notes: [], money: [], sleep }, 'me', usual, now), []);
});

test('with Do Not Disturb nothing comes, and it is all back afterwards', () => {
  const data = { events: [event({ event_date: '2027-01-01', repeats: 'weekly' })] };
  assert.equal(plan(data, { silent: true, bed: true }).length, 0);
  assert.ok(plan(data, { silent: false }).length > 0);
});

test('what the other one does is quiet with Do Not Disturb, or for today', () => {
  assert.equal(quietUntil({ silent: false, quiet: null }, '2026-05-04'), null);
  assert.equal(quietUntil({ silent: false, quiet: '2026-05-03' }, '2026-05-04'), null);
  assert.equal(quietUntil({ silent: false, quiet: '2026-05-04' }, '2026-05-04'), new Date(2026, 4, 5).toISOString());
  assert.ok(Date.parse(quietUntil({ silent: true, quiet: null }, '2026-05-04')!) > Date.now() + 1e12);
});
