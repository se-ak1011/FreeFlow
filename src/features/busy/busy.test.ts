import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Activity } from '../../lib/types.ts';
import { doing, dullKey, forgotten, howLong, marksWith, reallyWas, sinceUntil } from './busy.ts';
import { ideaAt, ideasFor, withGames } from './ideas.ts';

const at = (time: string, day = 27) => { const [h, m] = time.split(':').map(Number); return new Date(2026, 11, day, h, m); };
const day = '2026-12-27';
const act = (more: Partial<Activity> = {}): Activity => ({ id: 'x', person_id: 'a', kind: 'event', item_id: 'dentist', title: 'Dentist', day, started_at: at('10:05').toISOString(), ends_about: null, ended_at: null, ...more });

test('someone is busy from Start until Stop, and not forever', () => {
  const now = at('10:28').getTime();
  assert.equal(doing([act()], 'a', now)[0]?.title, 'Dentist');
  assert.equal(doing([act()], 'b', now).length, 0);
  assert.equal(doing([act({ ended_at: at('10:20').toISOString() })], 'a', now).length, 0);
  assert.deepEqual(doing([act(), act({ id: 'y', item_id: 'lunch', title: 'Lunch' })], 'a', now).map((a) => a.title), ['Dentist', 'Lunch']);
  assert.equal(doing([act()], 'a', at('23:00').getTime()).length, 0);
  assert.equal(howLong(act(), now), '23 minutes');
  assert.equal(howLong(act(), at('11:10').getTime()), '1 hour 5');
  assert.equal(howLong(act(), at('10:05').getTime()), 'just started');
  assert.equal(sinceUntil(act({ ends_about: at('11:00').toISOString() }), now), 'Since 10:05, until about 11:00');
  assert.equal(sinceUntil(act({ ends_about: at('10:20').toISOString() }), now), 'Since 10:05');
  assert.equal(forgotten(act({ ends_about: at('11:00').toISOString() }), at('12:30').getTime()), true);
  assert.equal(forgotten(act(), at('12:30').getTime()), false);
});

test('the day follows what really happened', () => {
  assert.deepEqual(reallyWas([act()], 'dentist', day, 11 * 60), { from: 605, to: 660, running: true });
  assert.deepEqual(reallyWas([act({ ended_at: at('10:40').toISOString() })], 'dentist', day, 11 * 60), { from: 605, to: 640, running: false });
  assert.equal(reallyWas([act()], 'dentist', '2026-12-28', 11 * 60), undefined);
  assert.equal(reallyWas([act()], 'dentist', day, null), undefined);
  assert.equal(reallyWas([act({ started_at: at('23:30').toISOString(), ended_at: at('00:20', 28).toISOString() })], 'dentist', day, null)?.to, 24 * 60);

  const lunch = act({ kind: 'routine', item_id: 'lunch', started_at: at('13:10').toISOString() });
  const routine = [{ id: 'lunch', minutes: 45 }];
  const [mark] = marksWith([], [lunch], day, 13 * 60 + 20, routine, 30);
  assert.deepEqual([mark.at, mark.minutes, mark.state], ['13:10', 45, null]);
  assert.equal(marksWith([], [lunch], day, 14 * 60 + 30, routine, 30)[0].minutes, 80);
  const eaten = { ...lunch, ended_at: at('13:35').toISOString() };
  assert.equal(marksWith([{ day, item_id: 'lunch', at: null, minutes: null, state: 'done' }], [eaten], day, 900, routine, 30)[0].state, 'done');
  // A to-do that was stopped halfway finds a new place.
  assert.deepEqual(marksWith([], [act({ kind: 'task', item_id: 't', ended_at: at('10:40').toISOString() })], day, 900, routine, 30), []);
});

test('what someone dislikes is remembered by itself or by name', () => {
  assert.equal(dullKey(act({ title: ' Dentist ' })), 'dentist');
  assert.equal(dullKey(act({ kind: 'routine', item_id: 'lunch', title: 'Lunch: pasta' })), 'lunch');
});

test('ideas are their own first, and never tiring on a low day', () => {
  const texts = (about: Parameters<typeof ideasFor>[0], low = false) => ideasFor(about, low).map((i) => i.text);
  const mine = { breaks: ['10 push-ups', 'Doodle something'], hobbies: '', loves: '' };
  assert.deepEqual(texts(mine), ['10 push-ups', 'Doodle something']);
  assert.deepEqual(texts(mine, true), ['Doodle something']);
  assert.ok(texts({ breaks: ['10 push-ups'], hobbies: '', loves: '' }, true).length > 3);
  assert.ok(texts({ breaks: ['Doodle something'], hobbies: 'Guitar and chess', loves: '' }).some((t) => t.includes('favourite song')));
  assert.ok(ideasFor({ breaks: ['A puzzle', 'Doodle something'], hobbies: '', loves: '' }, false).some((i) => i.answer));
  assert.ok(ideasFor({ breaks: ['A puzzle'], hobbies: '', loves: '' }, false).every((i) => i.answer));
  assert.ok(ideasFor(undefined, true).every((i) => !i.moves) && ideasFor(undefined, false).some((i) => i.moves));
  const all = ideasFor(undefined, false);
  assert.notEqual(ideaAt(all, 3, 0).text, ideaAt(all, 3, 1).text);
});

test('games are among the ideas, whatever else someone likes', () => {
  const list = withGames(ideasFor({ breaks: ['Tea in the good mug'], hobbies: '', loves: '' }, true));
  assert.equal(list[0].text, 'Tea in the good mug');
  assert.ok(list[1].game);
  const long = withGames(ideasFor(undefined, false));
  assert.deepEqual([...new Set(long.flatMap((i) => i.game ?? []))].sort(), ['crossword', 'snake', 'sudoku', 'words']);
  assert.ok(long.filter((i) => !i.game).length > long.length / 2, 'something else more often than a game');
});
