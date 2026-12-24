import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { follows, fromTemplate, pageTemplates, type PageKey } from './templates.ts';

test('every page has three or four templates that differ and only use cards the page knows', () => {
  // Money keeps its three pages in one file.
  const file = (page: PageKey) => (page === 'future' || page === 'generations' ? 'money' : page);
  for (const area of Object.keys(pageTemplates) as PageKey[]) {
    const page = readFileSync(`src/app/(app)/(tabs)/${file(area)}/index.tsx`, 'utf8');
    const known = (id: string) => new RegExp(`^ {4}${id}: `, 'm').test(page);
    const list = pageTemplates[area];
    assert.ok(list.length === 3 || list.length === 4, area);
    for (const template of list) {
      const ids = template.cards.map((c) => c.id);
      assert.equal(new Set(ids).size, ids.length, `${area}, ${template.label}: a card twice`);
      for (const id of ids) assert.ok(known(id), `${area}, ${template.label}: ${id}`);
      assert.deepEqual(list.filter((other) => follows(template.cards, other, () => true, () => false)), [template]);
    }
  }
});

test('a template keeps the chart and colours someone chose', () => {
  const now = [{ id: 'piles', chart: 'garden' as const }, { id: 'tasks', tone: 'plum' as const, folded: true }];
  const next = fromTemplate(now, pageTemplates.home[1]);
  assert.deepEqual(next.find((c) => c.id === 'tasks'), { id: 'tasks', wide: true, tone: 'plum' });
  assert.equal(fromTemplate(now, pageTemplates.home[0])[0].chart, 'garden');
});

test('hidden cards and the width of cards that are always wide make no difference', () => {
  const [overview] = pageTemplates.business;
  const now = overview.cards.filter((c) => c.id !== 'income').map((c) => (c.id === 'about' ? { ...c, wide: true } : c));
  assert.ok(follows(now, overview, (id) => id !== 'income', (id) => id === 'about'));
  assert.ok(!follows(now, overview, () => true, (id) => id === 'about'));
});
