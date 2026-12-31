import { w, type Words } from '../words.ts';

const month = 29.530588853;
/** A new moon: 6 January 2000, 18:14 UTC. */
const known = Date.UTC(2000, 0, 6, 18, 14);

export interface Moon { /** Days since the last new moon. */ age: number; /** How much of it is lit, from 0 to 1. */ lit: number; growing: boolean; name: Words; note: Words; when: Words }

const night = (name: Words, when: Words) => ({ name, when });
const evening = w('Look for it when the sun goes down', 'Búscala cuando se pone el sol');
const late = w('It comes up when you’re asleep', 'Sale cuando ya duermes');
const morning = w('Look for it in the morning', 'Búscala por la mañana');
const nights = [
  night(w('New moon', 'Luna nueva'), w('It is there, but we can’t see it tonight', 'Está ahí, pero esta noche no se ve')),
  night(w('Crescent moon', 'Luna creciente'), evening),
  night(w('Half moon', 'Cuarto creciente'), w('Look for it in the afternoon', 'Búscala por la tarde')),
  night(w('Nearly full', 'Casi llena'), w('Look for it before bedtime', 'Búscala antes de dormir')),
  night(w('Full moon', 'Luna llena'), w('It comes up when the sun goes down', 'Sale cuando se pone el sol')),
  night(w('A little less than full', 'Ya no está llena'), late),
  night(w('Half moon', 'Cuarto menguante'), morning),
  night(w('Thin moon', 'Luna menguante'), morning),
];

/** What the moon looks like at a moment. Good to about half a day, and seen from the north of the world. */
export function moonAt(date: Date): Moon {
  const age = ((((date.getTime() - known) / 86_400_000) % month) + month) % month;
  const lit = (1 - Math.cos((age / month) * 2 * Math.PI)) / 2;
  const growing = age < month / 2;
  // New, half and full are moments: they get about two nights, the rest lies between them.
  const near = (part: number) => Math.min(Math.abs(age - part * month), month - Math.abs(age - part * month)) < 1.1;
  const which = near(0) ? 0 : near(0.25) ? 2 : near(0.5) ? 4 : near(0.75) ? 6 : [1, 3, 5, 7][Math.floor((age / month) * 4)];
  const note = which === 4 ? w('We see all of its bright side', 'Vemos toda la cara iluminada') : growing ? w('It gets bigger every night', 'Cada noche se ve más grande') : w('It gets smaller every night', 'Cada noche se ve más pequeña');
  return { age, lit, growing, ...nights[which], note: which === 0 ? w('A new one begins', 'Empieza una nueva') : note };
}
/** The moon of a day, at nine in the evening where the phone is. */
export const moonOn = (day: Date) => moonAt(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 21));

/** The lit part, on a field of 100 by 100. Growing it is lit on the right, shrinking on the left. */
export function litPath({ lit, growing }: Pick<Moon, 'lit' | 'growing'>, r = 48): string {
  const inner = Math.abs(1 - 2 * lit) * r;
  const side = growing ? 1 : 0;
  // The edge of the shadow bends towards the dark side once more than half is lit.
  const bend = lit > 0.5 ? side : 1 - side;
  return `M50 ${50 - r}A${r} ${r} 0 0 ${side} 50 ${50 + r}A${inner.toFixed(2)} ${r} 0 0 ${bend} 50 ${50 - r}Z`;
}
