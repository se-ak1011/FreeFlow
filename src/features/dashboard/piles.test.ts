import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Business, BusinessEntry, Goal, MoneyItem, Task } from '../../lib/types.ts';
import { collectPiles, type PileSource } from './piles.ts';

const now = '2026-05-10';
const nothing: PileSource = { tasks: [], notes: [], lists: [], goals: [], checkIns: [], submissions: [], bridges: [], money: [], businesses: [] };
const task = (id: string, assigned_to: string | null, due_on: string | null = null): Task => ({ id, title: id, description: '', assigned_to, due_on, completed_at: null, created_by: null, created_at: '2026-05-01T10:00:00', let_go: false, limit_from: null, start_urgency: 'green', voice_path: null, completed_by: null, outcome: '', outcome_at: null, urgency: null, outcome_voice_path: null, event_id: null, event: null, steps: [] });
const pile = (from: Partial<PileSource>) => collectPiles({ ...nothing, ...from }, 'me', now);

test('only a deadline can be late, and what only your partner does is left out', () => {
  const found = pile({ tasks: [task('open', null), task('theirs', 'partner', '2026-05-01'), task('soon', 'me', '2026-05-12'), task('late', 'me', '2026-05-09')] });
  assert.equal(pile({ tasks: [{ ...task('tax', 'me', '2026-05-09'), serious: true }] })[0].late, true);
  assert.deepEqual(found.map((w) => [w.id, w.late]), [['late', false], ['soon', false], ['open', false]]);
});

test('a shopping list is one thing, and an empty one is nothing', () => {
  const item = (id: string, purchased_at: string | null) => ({ id, list_id: 'l', name: id, quantity: '', purchased_at });
  const found = pile({ lists: [{ id: 'l', name: 'Food', shopping_items: [item('a', null), item('b', null), item('c', now)] }, { id: 'e', name: 'Empty', shopping_items: [item('d', now)] }] });
  assert.deepEqual(found.map((w) => `${w.title}: ${w.note}`), ['Food: 2 to buy']);
});

test('payments count for the coming week, and activities until you have answered', () => {
  const bill = (id: string, starts_on: string, direction: 'in' | 'out' = 'out'): MoneyItem =>
    ({ id, direction, title: id, amount: 1, category: 'bills', repeats: 'once', starts_on, ends_on: null, paid_by: null });
  const checkIn = { id: 'c', created_by: null, created_at: `${now}T10:00:00` };
  const from = { money: [bill('rent', '2026-05-17'), bill('later', '2026-05-18'), bill('pay', now, 'in')], checkIns: [checkIn] };
  assert.deepEqual(pile(from).map((w) => w.title), ['Pay rent', 'Answer the check-in']);
  assert.deepEqual(pile({ ...from, submissions: [{ activity_id: 'c', user_id: 'me', submitted_at: now }] }).map((w) => w.title), ['Pay rent']);
});

test('businesses pile up to-dos, receipts to check and unpaid income', () => {
  const entry = (id: string, more: Partial<BusinessEntry>): BusinessEntry =>
    ({ id, business_id: 'b', direction: 'in', title: id, amount: 1, happened_on: now, category: 'sales', paid: true, tax_rate: 0, business_share: 100, receipt_path: null, needs_review: false, ...more });
  const todo = (id: string, completed_at: string | null) => ({ id, business_id: 'b', title: id, description: '', due_on: null, limit_from: null, start_urgency: 'green' as const, completed_at, event_id: null, event: null, steps: [] });
  const business: Business = {
    id: 'b', owner_id: 'me', relationship_id: null, name: 'Shop', about: '', stage: 'running', tax_rate: 30, created_by: 'me', logo_path: null, logo_dark: false, business_photos: [], business_pages: [], business_events: [],
    business_tasks: [todo('todo', null), todo('done', now)],
    business_entries: [entry('paid', {}), entry('new', { paid: false }), entry('old', { paid: false, happened_on: '2026-04-01' }), entry('receipt', { direction: 'out', needs_review: true })],
  };
  assert.deepEqual(pile({ businesses: [business] }).map((w) => [w.id, w.late]), [['old', true], ['todo', false], ['new', false], ['receipt', false]]);
  assert.equal(pile({ businesses: [{ ...business, stage: 'paused' }] }).some((w) => w.id === 'todo'), false);
});

test('steps of finished goals are not waiting', () => {
  const goal = (status: Goal['status']): Goal => ({
    id: 'g', kind: 'goal', category: 'other', title: 'g', description: '', target_on: null, status, goal_reviews: [],
    goal_commitments: [{ id: 's', body: 's', assigned_to: null, done_at: null }],
  });
  assert.equal(pile({ goals: [goal('active')] }).length, 1);
  assert.equal(pile({ goals: [goal('completed')] }).length, 0);
});
