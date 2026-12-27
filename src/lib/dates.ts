// Calendar days are plain 'YYYY-MM-DD' strings, so they never shift with time zones.

const pad = (n: number) => String(n).padStart(2, '0');

export const toDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toDay(new Date());
/** 'HH:MM' */
export const timeNow = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export function fromDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(day: string, amount: number): string {
  const d = fromDay(day);
  d.setDate(d.getDate() + amount);
  return toDay(d);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((fromDay(to).getTime() - fromDay(from).getTime()) / 86_400_000);
}

/** "Today", "Tomorrow", "Fri 9 Jan", with the year when it isn't this one. */
export function dayLabel(day: string, now = today()): string {
  const diff = daysBetween(now, day);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return fromDay(day).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(day.slice(0, 4) !== now.slice(0, 4) && { year: 'numeric' }),
  });
}

export const stampLabel = (timestamp: string) => dayLabel(toDay(new Date(timestamp)));

export const monthLabel = (month: string) =>
  fromDay(`${month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

export function addMonths(month: string, amount: number): string {
  const [y, m] = month.split('-').map(Number);
  return toDay(new Date(y, m - 1 + amount, 1)).slice(0, 7);
}

/** Weeks of a month, Monday first, with null for cells outside it. */
export function monthGrid(month: string): (string | null)[][] {
  const first = fromDay(`${month}-01`);
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = Array((first.getDay() + 6) % 7).fill(null);
  for (let d = 1; d <= length; d++) cells.push(`${month}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
