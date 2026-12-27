import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entriesBetween } from '../calendar/entries.ts';
import { birthdaysBetween, birthdayText, filledIn, isOccasion, noAbout, readBirthday, soonBirthday } from './about.ts';

test('a birthday is read the way people write it', () => {
  for (const [text, day] of [['14 5 1990', '1990-05-14'], ['14/05/90', '1990-05-14'], ['14th May 1990', '1990-05-14'], ['14 may', '--05-14'], ['29 Feb', '--02-29'], ['1.12.05', '2005-12-01'],
    ['31 6 1990', null], ['14 5 2090', null], ['May', null], ['14 foo', null]] as const) assert.equal(readBirthday(text, 2026), day, text);
  assert.equal(birthdayText('1990-05-14'), '14 May 1990');
  assert.equal(birthdayText('--02-29'), '29 February');
  // What is shown can be read back.
  assert.equal(readBirthday(birthdayText('1990-05-14'), 2026), '1990-05-14');
  assert.equal(readBirthday(birthdayText('--05-14'), 2026), '--05-14');
});

const ben = { id: 'b', name: 'Ben’s', birthday: '1990-01-05' };
test('birthdays come back every year in the calendar', () => {
  assert.deepEqual(birthdaysBetween([ben], '2027-01-01', '2028-12-31').map((b) => [b.day, b.turns]), [['2027-01-05', 37], ['2028-01-05', 38]]);
  assert.equal(birthdaysBetween([{ ...ben, birthday: '--02-29' }], '2027-01-01', '2027-12-31')[0].day, '2027-02-28');
  assert.equal(soonBirthday(ben, '2026-12-27')?.days, 9);
  assert.equal(soonBirthday(ben, '2026-12-01'), null);
  const nothing = { events: [], tags: [], tasks: [], notes: [], money: [] };
  const [entry] = entriesBetween({ ...nothing, people: [ben] }, '2027-01-01', '2027-01-31', '#fff');
  assert.equal(entry.title, 'Ben’s birthday');
  const own = { id: 'e', title: 'Ben birthday', event_date: '2027-01-05', repeats: 'yearly', repeats_until: null, end_date: null, tag_id: null, assigned_to: null, start_time: null, end_time: null } as never;
  assert.equal(entriesBetween({ ...nothing, events: [own], people: [ben] }, '2027-01-01', '2027-01-31', '#fff').length, 1);
});

test('occasions and what is filled in', () => {
  assert.ok(isOccasion('Our Anniversary') && isOccasion('Christmas dinner') && !isOccasion('Dentist'));
  assert.equal(filledIn(noAbout('a')).done, 0);
  assert.equal(filledIn({ ...noAbout('a'), job: 'Baker', breaks: ['A puzzle'] }).done, 2);
});
