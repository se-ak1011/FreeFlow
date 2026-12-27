import type { Area } from '../theme.ts';
import type { IconName } from './ui';

export interface Tab { area: Area; title: string; icon: IconName }
export const tabs: Tab[] = [
  { area: 'home', title: 'Home', icon: 'grid' },
  { area: 'household', title: 'Household', icon: 'home' },
  { area: 'us', title: 'Us', icon: 'message-circle' },
  { area: 'kids', title: 'Kids', icon: 'smile' },
  { area: 'calendar', title: 'Calendar', icon: 'calendar' },
  { area: 'money', title: 'Money', icon: 'credit-card' },
  { area: 'me', title: 'Me', icon: 'user' },
  { area: 'business', title: 'Business', icon: 'briefcase' },
  { area: 'tax', title: 'Tax pot', icon: 'percent' },
];

/** The tabs someone uses, in the order they chose. Ones they never placed, such as new ones, come last. */
export function myTabs({ money, business, kids, couple = true, order = [] }: { money: boolean; business: boolean; /** Someone alone, or with a housemate, has no Us. */ couple?: boolean; /** Whether there are any. */ kids?: boolean; order?: Area[] }): Tab[] {
  const at = (area: Area) => { const i = order.indexOf(area); return i < 0 ? order.length : i; };
  const uses: Partial<Record<Area, boolean>> = { money, business, tax: business, kids: Boolean(kids), us: couple };
  return tabs.filter((t) => uses[t.area] ?? true).sort((a, b) => at(a.area) - at(b.area));
}

export interface TabGroup { title: string; icon: IconName; tabs: Tab[] }
const groups: { title: string; icon: IconName; areas: Area[] }[] = [
  { title: 'Together', icon: 'heart', areas: ['household', 'us', 'kids', 'money'] },
  { title: 'Work', icon: 'briefcase', areas: ['business', 'tax'] },
];

/** What that is called for someone alone or with a housemate. */
const daily = { title: 'Daily life', icon: 'coffee' as const };

/** Tabs that belong together behind one button, which stands where the first of them would. */
export function groupTabs(list: Tab[]): TabGroup[] {
  const result: TabGroup[] = [];
  const alone = !list.some((t) => t.area === 'us');
  for (const tab of list) {
    const group = groups.find((g) => g.areas.includes(tab.area));
    const members = group ? list.filter((t) => group.areas.includes(t.area)) : [tab];
    if (members[0] !== tab) continue;
    result.push(group && members.length > 1 ? { ...(alone && group.title === 'Together' ? daily : { title: group.title, icon: group.icon }), tabs: members } : { title: tab.title, icon: tab.icon, tabs: members });
  }
  return result;
}

/** What goes left and right of Home when Home is in the middle: yourself and the family on one side, work on the other. */
export function aroundHome(list: Tab[]): { before: TabGroup[]; home: Tab; after: TabGroup[] } {
  const pick = (...areas: Area[]) => list.filter((t) => areas.includes(t.area));
  const alone = (t: Tab): TabGroup => ({ title: t.title, icon: t.icon, tabs: [t] });
  const work = pick('business', 'tax');
  // Without a business there is room for something else.
  const last = work.length ? { title: 'Business', icon: 'briefcase' as const, tabs: work } : alone(pick('money')[0] ?? pick('calendar')[0]);
  const family = pick('household', 'us', 'kids', 'calendar', 'money').filter((t) => !last.tabs.includes(t));
  return { before: [...pick('me').map(alone), list.some((t) => t.area === 'us') ? { title: 'Family', icon: 'users', tabs: family } : { ...daily, tabs: family }], home: pick('home')[0], after: [last] };
}

/** Moves a tab one place among the ones in use. */
export function moveTab(list: Tab[], area: Area, step: -1 | 1): Area[] {
  const order = list.map((t) => t.area);
  const from = order.indexOf(area);
  const to = from + step;
  if (from < 0 || to < 0 || to >= order.length) return order;
  order.splice(to, 0, ...order.splice(from, 1));
  return order;
}
