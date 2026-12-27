import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aroundHome, groupTabs, moveTab, myTabs } from './tabs.ts';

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

test('Home stays in the middle: two buttons before it, one after', () => {
  const show = (money: boolean, business: boolean) => { const { before, home, after } = aroundHome(myTabs({ money, business })); return [before, [{ title: home.title, tabs: [home] }], after].map((side) => side.map((g) => `${g.title}(${areas(g.tabs)})`).join(' ')); };
  assert.deepEqual(show(true, true), ['Me(me) Family(household us calendar money)', 'Home(home)', 'Business(business tax)']);
  assert.deepEqual(show(true, false), ['Me(me) Family(household us calendar)', 'Home(home)', 'Money(money)']);
  assert.deepEqual(show(false, false), ['Me(me) Family(household us)', 'Home(home)', 'Calendar(calendar)']);
});

test('the kids have a tab with the family, once there are any', () => {
  const list = myTabs({ ...all, kids: true });
  assert.equal(areas(list), 'home household us kids calendar money me business tax');
  assert.equal(areas(aroundHome(list).before[1].tabs), 'household us kids calendar money');
});

test('there is no Us for someone alone or with a housemate', () => {
  assert.equal(areas(myTabs({ ...all, couple: false, kids: true })), 'home household kids calendar money me business tax');
  assert.equal(aroundHome(myTabs({ ...all, couple: false })).before[1].title, 'Daily life');
  assert.equal(groupTabs(myTabs({ ...all, couple: false }))[1].title, 'Daily life');
});
