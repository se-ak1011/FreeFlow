import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Task } from '../../lib/types.ts';
import { collectNews, worst, type NewsSource } from './news.ts';

const [me, ben] = ['me', 'ben'];
const task = (id: string, more: Partial<Task> = {}): Task => ({
  limit_from: null, start_urgency: 'green', event_id: null, event: null, steps: [],
  id, title: id, description: '', assigned_to: null, due_on: null, completed_at: null, created_by: ben, created_at: '2026-05-10T10:00:00Z', voice_path: null, completed_by: null, outcome: '', outcome_at: null, urgency: null, outcome_voice_path: null, ...more,
});
const none: NewsSource = { open: [], done: [], quickNotes: [], notes: [], events: [], suggestions: [], rewards: [], seen: [] };
const ids = (from: Partial<NewsSource>) => collectNews({ ...none, ...from }, { id: ben, name: 'Ben' }, me, '2026-05-12').map((n) => `${n.id} ${n.level}`);
const done = { completed_at: '2026-05-11T10:00:00Z', completed_by: ben };

test('finished tasks are news when there is something to tell, urgent first', () => {
  assert.deepEqual(ids({ done: [
    task('plain', done), task('written by me', { ...done, outcome: 'x', urgency: 'red' }), task('told more since', { ...done, outcome: 'x', outcome_at: '2026-05-12T09:00:00Z' }),
    task('green', { ...done, urgency: 'green' }), task('said', { ...done, outcome_voice_path: 'x' }), task('orange', { ...done, urgency: 'orange' }), task('red', { ...done, urgency: 'red', completed_at: '2026-05-10T10:00:00Z' }),
  ], seen: ['written by me', 'told more since'].map((item_id) => ({ item_id, seen_at: '2026-05-11T10:00:01Z' })) }), ['red red', 'orange orange', 'told more since new', 'green new', 'said new']);
});

test('only what your partner added, recently, and you have not looked at', () => {
  assert.deepEqual(ids({ open: [task('for me', { assigned_to: me }), task('theirs', { assigned_to: ben }), task('my own', { assigned_to: me, created_by: me }), task('old', { assigned_to: me, created_at: '2026-04-01T10:00:00Z' }), task('seen', { assigned_to: me })], seen: [{ item_id: 'seen', seen_at: '2026-05-10T11:00:00Z' }] }), ['for me new']);
  assert.deepEqual(collectNews({ ...none, open: [task('a', { assigned_to: me })] }, null, me, '2026-05-12'), []);
});

test('a dot takes the colour of what matters most', () => {
  assert.equal(worst(['new', 'orange', 'red']), 'red');
  assert.equal(worst(['new', 'orange']), 'orange');
  assert.equal(worst(['new']), 'new');
});

test('suggestions and surprises say who, and a surprise not what', () => {
  const at = '2026-05-11T10:00:00Z';
  const idea = { id: 's', title: 'Date night', note: '', day: '2026-05-12', starts: '20:00', state: 'open' as const, created_by: ben, asked_by: ben, changed_by: ben, changed_at: at, created_at: at, event_id: 'e', suggestion_notes: [] };
  const reward = { id: 'r', task_id: 't', made_by: ben, words: 'A foot rub', photo_path: null, won_by: me, won_at: at, task: { title: 'Laundry' } };
  const event = { id: 'e', title: 'Date night', created_by: ben, created_at: at, event_date: '2026-05-12', end_date: null, repeats: 'once' } as NewsSource['events'][number];
  const found = collectNews({ ...none, suggestions: [idea, { ...idea, id: 'mine', changed_by: me }], rewards: [reward, { ...reward, id: 'hidden', made_by: me, won_by: null, won_at: null }], events: [event] }, { id: ben, name: 'Ben' }, me, '2026-05-12');
  assert.deepEqual(found.map((n) => `${n.id}: ${n.detail}`), ['s: Ben suggests this: tonight, 20:00', 'r: Ben hid it in “Laundry”']);
  assert.ok(!JSON.stringify(found.map(({ title, detail }) => [title, detail])).includes('foot'));
});
