import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DayMark, RoutineItem } from '../../lib/types.ts';
import { toMinute } from './plan.ts';
import { quickStart } from './quick.ts';
import { dailyAtFirst } from './routine.ts';

const day = '2026-05-13';
const routine: RoutineItem[] = dailyAtFirst.map((r, i) => ({ ...r, id: String(i) }));
const event = (title: string, from: string, to: string) => ({ title, from: toMinute(from), to: toMinute(to) });
const dentist = event('Dentist', '10:00', '11:00');
const start = (now: string, events: Parameters<typeof quickStart>[4] = [dentist], marks: DayMark[] = []) => quickStart(routine, marks, day, toMinute(now), events);
const row = (q: ReturnType<typeof start>) => q!.marks.map((m) => `${m.item_id} ${m.at} ${m.minutes}`);

test('up late with an appointment soon: something quick, and go', () => {
  const quick = start('09:00');
  assert.equal(quick?.title, 'A banana-and-go kind of morning');
  assert.equal(quick?.text, 'Dentist is at 10:00, so here’s the short version: something quick to eat, then Brush teeth.');
  assert.equal(quick?.ready, '09:30');
  assert.deepEqual(row(quick), ['0 09:05 10', '1 09:15 5']);
});

test('how far away it is makes the difference', () => {
  const at = (now: string, way: number) => start(now, [{ ...dentist, way }]);
  assert.equal(at('08:30', 30), null);
  const far = at('08:30', 75);
  assert.equal(far?.ready, '08:45');
  assert.deepEqual(row(far), ['0 08:35 10', '1 08:45 5'], 'teeth, and then the door');
  assert.equal(at('09:00', 10), null, 'round the corner: time for all of it');
  assert.equal(row(at('09:20', 50))[0], '0 11:55 30', 'the way back counts too');
});

test('no advice where there is time enough, or nothing to be at', () => {
  assert.equal(start('08:30'), null);
  assert.equal(start('09:00', []), null);
  assert.equal(start('10:30'), null, 'it has begun already');
  assert.equal(start('09:00', [event('Dentist', '14:00', '15:00')]), null);
  assert.equal(start('09:00', [dentist], ['0', '1'].map((item_id) => ({ day, item_id, at: null, minutes: null, state: 'done' }))), null);
});

test('what does not fit is for afterwards, around what else there is', () => {
  const quick = start('09:28', [dentist, event('Haircut', '11:20', '12:00')]);
  assert.equal(quick?.title, 'Grab and go');
  assert.match(quick!.text, /soon\. Brush teeth, and go\. Take a banana .* have breakfast when you’re back\.$/);
  assert.deepEqual(row(quick), ['1 09:35 5', '0 12:00 30']);
  assert.equal(start('09:40')?.ready, null);
  assert.deepEqual(row(start('09:10')), ['0 09:15 10', '1 09:25 5']);
  assert.deepEqual(row(start('09:15')), ['0 09:20 10', '1 09:30 5'], 'nobody goes to the dentist without brushing their teeth');
});
