import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Business } from '../../lib/types.ts';
import { activeOnes, businessEntries } from './calendar.ts';

const event = (business_id: string, title: string) => ({ id: title, business_id, title, description: '', event_date: '2027-01-05', start_time: null, end_time: null, end_date: null, repeats: 'once' as const, repeats_until: null, place: '' });
const todo = (business_id: string, title: string, due_on: string | null, completed_at: string | null = null) => ({ id: title, business_id, title, description: '', due_on, limit_from: null, start_urgency: 'green' as const, completed_at });
const make = (id: string, stage: Business['stage']) => ({ id, name: id.toUpperCase(), stage, business_events: [event(id, `${id} event`)], business_tasks: [todo(id, `${id} todo`, '2027-01-06'), todo(id, `${id} someday`, null), todo(id, `${id} done`, '2027-01-06', 'x')] }) as unknown as Business;
const list = [make('a', 'paused'), make('b', 'running'), make('c', 'idea')];
const show = (some: Business[], hidden: string[] = []) => businessEntries(list, some, '2027-01-01', '2027-01-31', hidden);

test('each business has its own colour, which stays when another is left out', () => {
  const all = show(activeOnes(list));
  assert.deepEqual(all.map((e) => e.title), ['b event', 'c event', 'b todo', 'c todo']);
  assert.equal(new Set(all.map((e) => e.color)).size, 2);
  const one = show(activeOnes(list), ['b']);
  assert.deepEqual(one.map((e) => [e.title, e.color, e.tag?.name]), [['c event', all[1].color, 'C'], ['c todo', all[1].color, 'C']]);
});
test('with one business nothing says which', () => {
  assert.ok(businessEntries([list[1]], [list[1]], '2027-01-01', '2027-01-31').every((e) => !e.tag));
});
