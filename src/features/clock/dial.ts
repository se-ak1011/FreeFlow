import { minute, type Timer } from './clock.ts';

/** How the clock looks. The first two are free. */
export const clockLooks = [{ value: 'analog', label: 'Hands' }, { value: 'digital', label: 'Digits' }, { value: 'sand', label: 'Sand', premium: true }, { value: 'cuckoo', label: 'Cuckoo', premium: true }] as const;
export type ClockLook = (typeof clockLooks)[number]['value'];
export const lookOf = (value: unknown): ClockLook => clockLooks.find((l) => l.value === value)?.value ?? 'analog';

/** Degrees from twelve o'clock. */
export const hands = (now: number) => { const d = new Date(now); const [h, m] = [d.getHours() % 12, d.getMinutes()]; return { hour: h * 30 + m / 2, minute: m * 6 + d.getSeconds() / 10 }; };

/** The minutes under a finger on a dial with this size, 1 to 60. A tap snaps to five, a finger that moves to one. */
export function minutesAt(x: number, y: number, size: number, step: 1 | 5): number {
  const degrees = (Math.atan2(x - size / 2, size / 2 - y) * 180) / Math.PI;
  const n = Math.round(((degrees + 360) % 360) / 6 / step) * step;
  return n === 0 ? 60 : n;
}
/** Dragging on past twelve stays at the end, instead of jumping from an hour to nothing or back. */
export const dragged = (before: number, next: number) => (before > 45 && next < 15 ? 60 : before < 15 && next > 45 ? 1 : next);

/** Where a finger is on a dial with this size, in degrees from twelve o'clock. */
export const angleAt = (x: number, y: number, size: number) => ((Math.atan2(x - size / 2, size / 2 - y) * 180) / Math.PI + 360) % 360;
/** How far a hand went from one place to the next, the short way round: back is less than nothing. */
export const turned = (from: number, to: number) => ((to - from + 540) % 360) - 180;
/** Whether a finger is on a hand that points this way. Close to the middle it could be any of them. */
export const onHand = (x: number, y: number, size: number, degrees: number) => {
  const out = Math.hypot(x - size / 2, y - size / 2) / size;
  // Wide enough for a finger, also on a small clock.
  const wide = Math.max(24, (Math.atan(30 / (0.36 * size)) * 180) / Math.PI);
  return out > 0.16 && out < 0.62 && Math.abs(turned(degrees, angleAt(x, y, size))) < wide;
};
/** As far as a hand can be pulled: twelve hours. */
export const furthest = 720 * 6;

/** The part of the dial that is still to go: an hour goes round once, and what is longer starts full. */
export const shareOf = (left: number, length: number) => Math.min(1, Math.max(0, left / Math.max(60 * minute, length)));

/** A slice of a circle, clockwise from twelve. */
export function slice(share: number, center: number, r: number): string {
  if (share <= 0) return '';
  if (share >= 0.9999) return `M${center - r} ${center}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;
  const a = share * 2 * Math.PI;
  return `M${center} ${center}V${center - r}A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${(center + r * Math.sin(a)).toFixed(2)} ${(center - r * Math.cos(a)).toFixed(2)}Z`;
}

/** The bird comes out on the hour. */
export const cuckoos = (now: number) => new Date(now).getMinutes() === 0;
/** Of all timers the one that is done first, and paused ones last. */
export const firstTimer = (timers: Timer[]) => [...timers].sort((a, b) => (a.ends ?? Infinity) - (b.ends ?? Infinity))[0] as Timer | undefined;
