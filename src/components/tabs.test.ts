import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupTabs, moveTab, myTabs } from './tabs.ts';

const areas = (list: { area: string }[]) => list.map((t) => t.area).join(' ');
const all = { money: true, business: true };

test('optional tabs only show when they are on', () => {
  assert.equal(areas(myTabs({ money: false, business: false })), 'home household us calendar me');
  assert.equal(areas(myTabs(all)), 'home household us calendar money me business tax');
});

test('tabs follow the chosen order, and unplaced ones come last', () => {
  assert.equal(areas(myTabs({ ...all, order: ['me', 'home'] })), 'me home household us calendar money business tax');
});

test('moving a tab stops at the ends', () => {
  const list = myTabs({ money: false, business: false });
  assert.deepEqual(moveTab(list, 'us', -1), ['home', 'us', 'household', 'calendar', 'me']);
  assert.deepEqual(moveTab(list, 'home', -1), ['home', 'household', 'us', 'calendar', 'me']);
  assert.deepEqual(moveTab(list, 'me', 1), ['home', 'household', 'us', 'calendar', 'me']);
});

test('groups stand where their first tab is, and a group of one is just that tab', () => {
  const names = (g: { title: string; tabs: { area: string }[] }[]) => g.map((x) => `${x.title}(${areas(x.tabs)})`).join(', ');
  assert.equal(names(groupTabs(myTabs(all))), 'Home(home), Together(household us money), Calendar(calendar), Me(me), Work(business tax)');
  assert.equal(names(groupTabs(myTabs({ ...all, order: ['tax', 'me', 'money'] }))), 'Work(tax business), Me(me), Together(money household us), Home(home), Calendar(calendar)');
});
