import type { RoutineItem } from '../../lib/types.ts';

const every = [1, 2, 3, 4, 5, 6, 7];
const item = (picture: string, title: string, starts: string, minutes: number, for_kids = true): Omit<RoutineItem, 'id'> => ({ title, picture, starts, minutes, days: every, for_kids, child_id: null });
/** To start with. The times are only a guess. */
export const dailyAtFirst = [
  item('breakfast', 'Breakfast', '08:00', 30), item('teeth', 'Brush teeth', '08:30', 5), item('lunch', 'Lunch', '12:30', 30),
  item('dinner', 'Dinner', '18:00', 45), item('teeth', 'Brush teeth', '19:30', 5), item('bed', 'Bedtime', '20:00', 30),
];

export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const daysLabel = (days: number[]) => {
  const has = (list: number[]) => days.length === list.length && list.every((d) => days.includes(d));
  return has(every) ? 'every day' : has([1, 2, 3, 4, 5]) ? 'weekdays' : has([6, 7]) ? 'weekends' : [...days].sort().map((d) => weekdays[d - 1]).join(' ');
};
