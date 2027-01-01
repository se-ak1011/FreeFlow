import type { IconName } from '@/components/ui';
import { signOf } from '@/features/calendar/picture';

const more: [RegExp, IconName][] = [[/\b(nap|sleep|bed ?time|lights out)\b/i, 'moon'], [/\b(bath|shower|water|plants?)\b/i, 'droplet'], [/\b(wash|washing|laundry|ironing)\b/i, 'wind'], [/\b(talk|chat)\b/i, 'message-circle'], [/\b(get up|wake|morning)\b/i, 'sunrise'], [/\b(play|toys?)\b/i, 'smile'], [/\b(medicine|tablets|pills)\b/i, 'heart']];
/** A sign for something by its name. */
export const iconOf = (title: string, plain: IconName = 'star'): IconName => {
  const own = more.find(([words]) => words.test(title))?.[1];
  const sign = own ?? signOf({ title, source: { kind: 'event' } as Parameters<typeof signOf>[0]['source'] });
  return sign === 'calendar' ? plain : sign;
};
