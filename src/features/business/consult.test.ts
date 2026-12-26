import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Business, BusinessPage, Consult } from '../../lib/types.ts';
import { refsOf, stepFrom } from '../flow/steps.ts';
import { describeBusiness, keepsFrom, picturesOf, spokenTo, todoAction, usesOf, type ConsultTurn } from './consult.ts';

const now = '2026-05-10';
const page = (more: Partial<BusinessPage>): BusinessPage => ({ id: 'p', business_id: 'b', part: null, title: '', body: 'x', sources: [], created_at: '2026-05-01T09:00:00Z', ...more });
const business = {
  id: 'b', owner_id: 'a', relationship_id: null, name: 'Candle corner', about: 'Soy candles in old teacups.', stage: 'building', tax_rate: 30, created_by: 'a', logo_path: 'b/logo.png', logo_dark: false,
  business_tasks: [{ id: 't', business_id: 'b', title: 'Order wicks', description: 'The cotton ones', due_on: '2026-05-12', completed_at: null }],
  business_events: [{ id: 'e', business_id: 'b', title: 'Craft fair', description: '', event_date: '2026-06-01', end_date: null, repeats: 'once', repeats_until: null }],
  business_entries: [{ id: 'i', business_id: 'b', direction: 'in', title: 'Fair', amount: 80, happened_on: '2026-05-02', category: 'sales', paid: true, tax_rate: 30, business_share: 100, receipt_path: null, needs_review: false }],
  business_photos: Array.from({ length: 8 }, (_, i) => ({ id: `f${i}`, business_id: 'b', path: `b/${i}.jpg`, caption: i ? '' : 'First teacup', created_at: '2026-05-03T09:00:00Z' })),
  business_pages: [page({ part: 'idea', body: 'Candles with a story' }), page({ id: 'r', title: 'Prices of candles', body: 'Between £12 and £25' })],
} as unknown as Business;
const said = (more: Partial<Consult> = {}): Consult => ({ reply: 'Good start.', question: null, answers: [], keep: [], todos: [], sources: [], safety: null, ...more });

test('the consultant gets the whole business', () => {
  const text = describeBusiness(business, usesOf(), 'customers', now);
  for (const part of [/Candle corner\. Stage: Building it/, /Soy candles in old teacups/, /idea \(The idea\): Candles with a story/, /customers \(Who it’s for\): empty/, /to work on: customers/, /Prices of candles, 2026-05-01: Between £12/, /Order wicks, due 2026-05-12 \(The cotton ones\)/, /2026-06-01: Craft fair/, /May 2026: £80 in, £0 out/, /newest 6 of 8 photos/]) assert.match(text, part);
  assert.deepEqual(picturesOf(business).map((p) => p.label).slice(0, 2), ['The logo', 'Photo of 2026-05-03: First teacup']);
  assert.equal(picturesOf(business).length, 7);
});

test('money and photos stay out when someone says so', () => {
  const text = describeBusiness(business, usesOf(['web']), null, now);
  assert.doesNotMatch(text, /£80|tax year/);
  assert.match(text, /may not look at the income/);
  assert.match(text, /may not look at the photos/);
  assert.deepEqual(usesOf([]), []);
});

test('what is worth keeping goes with where it was found', () => {
  const sources = [{ title: 'A shop', url: 'https://example.com/candles' }];
  const before: ConsultTurn[] = [{ from: 'me', text: 'Prices?' }, { from: 'flow', said: said({ sources }), keep: [], steps: [] }];
  const keeps = keepsFrom(said({ keep: [{ part: 'research', title: 'Rivals', body: 'Two shops' }, { part: 'idea', title: '', body: 'Candles with a story' }, { part: 'customers', title: 'x', body: ' Gift givers ' }] }), before, business);
  assert.deepEqual(keeps.map((k) => [k.page.part, k.page.title, k.page.body, k.page.sources.length]), [[null, 'Rivals', 'Two shops', 1], ['customers', '', 'Gift givers', 0]]);
});

test('a to-do it offers waits for a tap, and never lands in the past', () => {
  const refs = refsOf({ business: { businesses: [business], me: 'a' } });
  const step = stepFrom(todoAction({ title: 'Ask three friends', details: null, day: '2026-05-01', urgency: null }, now), refs, { me: 'a', partner: null, relationshipId: 'r' }, now);
  assert.equal(step?.now, false);
  assert.deepEqual([step?.values.business_id, step?.values.due_on], ['b', null]);
});

test('Flow hears what was kept and what was not', () => {
  const [open, done] = (['open', 'done'] as const).map((state) => ({ state, before: null, page: { business_id: 'b', part: 'offer' as const, title: '', body: 'Teacups at £18', sources: [] } }));
  const text = spokenTo([{ from: 'flow', said: said(), keep: [open, done], steps: [] }])[0].text;
  assert.match(text, /haven’t kept it: Teacups at £18/);
  assert.match(text, /They kept what you wrote for What you sell/);
});
