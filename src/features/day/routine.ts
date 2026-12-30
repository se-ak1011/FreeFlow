import type { RoutineItem } from '../../lib/types.ts';

const every = [1, 2, 3, 4, 5, 6, 7];
const item = (picture: string, title: string, starts: string, minutes: number, earliest: string, latest: string, for_kids = true): Omit<RoutineItem, 'id'> => ({ title, picture, starts, minutes, earliest, latest, days: every, for_kids, child_id: null });
/** To start with. The times are only a guess. */
export const dailyAtFirst = [
  item('breakfast', 'Breakfast', '08:00', 30, '07:00', '10:00'), item('teeth', 'Brush teeth', '08:30', 5, '07:30', '10:30'), item('lunch', 'Lunch', '12:30', 30, '11:00', '14:00'),
  item('dinner', 'Dinner', '18:00', 45, '17:00', '20:00'), item('teeth', 'Brush teeth', '19:30', 5, '19:00', '21:00'), item('bed', 'Bedtime', '20:00', 30, '19:30', '21:30'),
];

export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const daysLabel = (days: number[]) => {
  const has = (list: number[]) => days.length === list.length && list.every((d) => days.includes(d));
  return has(every) ? 'every day' : has([1, 2, 3, 4, 5]) ? 'weekdays' : has([6, 7]) ? 'weekends' : [...days].sort().map((d) => weekdays[d - 1]).join(' ');
};

/** What someone probably means when they let something move: an hour before, and until an hour after. */
export const rangeAround = (starts: string, minutes: number) => {
  const at = Number(starts.slice(0, 2)) * 60 + Number(starts.slice(3, 5));
  const time = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
  return { earliest: time(Math.max(0, at - 60)), latest: time(Math.min(23 * 60 + 55, at + minutes + 60)) };
};

/** To choose how long something takes, with how long it takes now among them. */
export const lengthsWith = (minutes: number) => [...new Set([5, 10, 15, 30, 45, 60, 90, 120, minutes])].sort((a, b) => a - b)
  .map((m) => ({ value: m, label: m < 60 ? `${m} min` : m === 60 ? '1 hour' : `${Number((m / 60).toFixed(2))} hours` }));
/** The same, for who doesn't know. */
export const lengthsOrNot = (minutes: number | null): { value: number | null; label: string }[] => [{ value: null, label: 'Not sure' }, ...lengthsWith(minutes ?? 30)];
