import { partOf, type Minute } from './plan.ts';

/** The colours of the sky through the day, at the top and at the horizon. Deep enough for white words. */
const skies: [Minute, string, string][] = [
  [0, '#0B0920', '#1D1640'], [300, '#0F0C2A', '#2A1C50'], [420, '#33276B', '#9A4F6B'], [560, '#3C4794', '#7F5790'], [780, '#2B5C9E', '#4F62AA'],
  [990, '#40439A', '#8E5480'], [1140, '#30206A', '#96496A'], [1260, '#150F38', '#3A2360'], [1440, '#0B0920', '#1D1640'],
];
const mix = (a: string, b: string, share: number) => `#${[1, 3, 5].map((i) => { const [x, y] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16)); return Math.round(x + (y - x) * share).toString(16).padStart(2, '0'); }).join('')}`;
export function skyAt(minute: Minute) {
  const i = Math.max(1, skies.findIndex(([m]) => m >= minute));
  const [[from, top, low], [to, nextTop, nextLow]] = [skies[i - 1], skies[i]];
  const share = (minute - from) / (to - from);
  return { top: mix(top, nextTop, share), low: mix(low, nextLow, share) };
}
/** How clearly the stars are out, from 0 to 1. */
export const starsAt = (minute: Minute) => Math.min(1, Math.max(0, minute < 720 ? (420 - minute) / 120 : (minute - 1110) / 120));
export const moonAt = (minute: Minute) => minute < 360 || minute >= 1140;

const [wakes, ends] = [6 * 60, 24 * 60];
/** How far along the arch a time is, from 0 to 1. What is before six is at its foot. */
export const along = (minute: Minute) => Math.min(1, Math.max(0, (minute - wakes) / (ends - wakes)));
/** A place on the arch, for a width of 100. */
export const onArch = (share: number): [number, number] => [50 - 44 * Math.cos(share * Math.PI), 38 - 31 * Math.sin(share * Math.PI)];
export const archTall = 41;
/** The arch between two times. */
export const archLine = (from: number, to: number) => Array.from({ length: 25 }, (_, i) => onArch(from + ((to - from) * i) / 24)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
export const stretches = [{ id: 'morning', from: 0, to: along(12 * 60), light: '#FFC7A8' }, { id: 'afternoon', from: along(12 * 60), to: along(17 * 60), light: '#FFE9B8' }, { id: 'evening', from: along(17 * 60), to: 1, light: '#C3AEFF' }] as const;
export const lightAt = (minute: Minute) => stretches.find((s) => s.id === partOf(minute))!.light;
/** Places on the arch for things that come after each other, moved apart until none covers another. */
export function beside(places: number[], room = 0.058): number[] {
  const step = Math.min(room, places.length > 1 ? 1 / (places.length - 1) : room);
  const order = places.map((_, i) => i).sort((a, b) => places[a] - places[b]);
  const result = [...places];
  order.forEach((i, n) => { if (n) result[i] = Math.max(result[i], result[order[n - 1]] + step); });
  let most = 1;
  for (const i of [...order].reverse()) { result[i] = Math.min(result[i], most); most = result[i] - step; }
  return result.map((r) => Math.max(0, r));
}
