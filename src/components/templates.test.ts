import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { tabs } from './tabs.ts';
import { cardsFor, follows, fromTemplate, pageTemplates, type PageKey } from './templates.ts';

test('every page has three or four templates that differ and only use cards the page knows', () => {
  const widgets = readFileSync('src/features/spaces/widgets.tsx', 'utf8');
  const [before, future, generations] = widgets.split(/^export const (?:future|generations)Widgets/m);
  const part = (name: string) => before.split(new RegExp(`^export (?:function use|const )${name}Widgets`, 'm'))[1].split(/^export /m)[0];
  const code: Record<PageKey, string> = {
    start: '', home: readFileSync('src/app/(app)/(tabs)/home/index.tsx', 'utf8'), money: readFileSync('src/features/money/present.tsx', 'utf8'), future, generations,
    household: part('Household'), us: part('us'), me: part('Me'), business: part('Business'), tax: part('Tax'),
  };
  // Home as a menu has a line for each tab, and three more.
  const spaces = [...tabs.map((t) => t.area as string), 'piles', 'notes', 'clock'];
  for (const area of Object.keys(pageTemplates) as PageKey[]) {
    const known = (id: string) => (area === 'start' ? spaces.includes(id) : new RegExp(`^ {4}${id}: `, 'm').test(code[area]));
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

test('pages that were arranged before get the cards that go with how someone uses the app', () => {
  const layouts = { me: [{ id: 'feeling' }], money: [{ id: 'month' }] };
  assert.equal(cardsFor('couple', layouts), layouts);
  assert.deepEqual(cardsFor('solo', layouts), { me: [{ id: 'feeling' }, { id: 'goals' }], money: layouts.money });
  const both = cardsFor('housemates', layouts);
  assert.deepEqual(both.money, [{ id: 'month' }, { id: 'split' }]);
  assert.equal(cardsFor('housemates', both), both);
  assert.deepEqual(cardsFor('housemates', {}), {});
});
