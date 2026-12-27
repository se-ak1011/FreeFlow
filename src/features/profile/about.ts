import { addDays, daysBetween } from '../../lib/dates.ts';
import type { AboutMe, PartnerNotes } from '../../lib/types.ts';
import { paymentDates } from '../money/schedule.ts';

type Words = 'bio' | 'job' | 'hobbies' | 'loves' | 'food' | 'avoid' | 'sizes' | 'wishes';
/** What someone can tell about themselves, in the order it is shown. `flow`: what Flow calls it. */
export const aboutFields: { key: Words; label: string; hint?: string; flow: string }[] = [
  { key: 'bio', label: 'A bit about me', flow: 'about' },
  { key: 'job', label: 'What I do', hint: 'Work, study, home, or everything at once.', flow: 'does' },
  { key: 'hobbies', label: 'Hobbies', flow: 'hobbies' },
  { key: 'loves', label: 'Things I love', hint: 'Colours, music, places, smells, films…', flow: 'loves' },
  { key: 'food', label: 'Favourite food and drink', flow: 'favourite food and drink' },
  { key: 'wishes', label: 'What I’d love one day', hint: 'Small or big. Handy when someone looks for a present.', flow: 'would love one day' },
  { key: 'sizes', label: 'My sizes', hint: 'Clothes, shoes, rings.', flow: 'sizes' },
  { key: 'avoid', label: 'Not for me', hint: 'Allergies, or things you really don’t enjoy.', flow: 'not for them' },
];
export const noAbout = (user_id: string): AboutMe => ({ user_id, photo_path: null, birthday: '', bio: '', job: '', hobbies: '', loves: '', food: '', avoid: '', sizes: '', wishes: '', breaks: [] });
/** The same words, seen from the other side. */
export const theirLabel = (label: string) => ({ 'A bit about me': 'About them', 'What I do': 'What they do', 'Things I love': 'Things they love', 'What I’d love one day': 'Would love one day', 'My sizes': 'Sizes', 'Not for me': 'Not for them' })[label] ?? label;
export const noNotes: PartnerNotes = { name: '', birthday: '', bio: '', job: '', hobbies: '', loves: '', food: '', avoid: '', sizes: '', wishes: '' };
/** What they wrote themselves, and where they left something out, what you wrote about them. */
export function withNotes(theirs: AboutMe | undefined, notes: PartnerNotes | null, id: string): AboutMe {
  const all = { ...(theirs ?? noAbout(id)) };
  for (const key of [...aboutFields.map((f) => f.key), 'birthday'] as const) all[key] ||= notes?.[key] ?? '';
  return all;
}
/** How many parts are filled in, and out of how many. */
export const filledIn = (a: AboutMe | undefined) => ({ done: a ? aboutFields.filter((f) => a[f.key]).length + [a.photo_path, a.birthday, a.breaks.length].filter(Boolean).length : 0, total: aboutFields.length + 3 });

/** Without a year it is kept as if in a leap year long ago, so that 29 February works too. */
const noYear = '1904';
const asDay = (birthday: string) => (birthday.startsWith('--') ? `${noYear}-${birthday.slice(2)}` : birthday);

/** Reads "14 5 1990", "14/05/90", "14 May" or "14 may 1990". Null if that is no day. */
export function readBirthday(text: string, thisYear: number): string | null {
  const found = text.trim().match(/^(\d{1,2})(?:st|nd|rd|th)?[\s./-]+(\d{1,2}|[a-z]{3,})\.?(?:[\s./,-]+(\d{4}|\d{2}))?$/i);
  if (!found) return null;
  const month = /^\d/.test(found[2]) ? Number(found[2]) : ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(found[2].slice(0, 3).toLowerCase()) + 1;
  const day = Number(found[1]);
  const short = found[3]?.length === 2 ? Number(found[3]) : null;
  const year = !found[3] ? null : short === null ? Number(found[3]) : short + (short + 2000 > thisYear ? 1900 : 2000);
  const real = new Date(year ?? Number(noYear), month - 1, day);
  if (month < 1 || month > 12 || day < 1 || real.getMonth() !== month - 1 || (year !== null && (year < 1900 || year > thisYear))) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year ?? '-'}-${pad(month)}-${pad(day)}`;
}
export function birthdayText(birthday: string): string {
  if (!birthday) return '';
  const [year, month, day] = asDay(birthday).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(!birthday.startsWith('--') && { year: 'numeric' }) });
}

export interface Person { id: string; name: string; birthday: string }
/** Birthdays from one day to another, in every year. */
export const birthdaysBetween = (people: Person[], from: string, to: string) => people.filter((p) => p.birthday).flatMap((person) =>
  paymentDates({ repeats: 'yearly', starts_on: asDay(person.birthday), ends_on: null }, from, to)
    .map((day) => ({ person, day, /** How old they turn, if they gave the year. */ turns: person.birthday.startsWith('--') ? null : Number(day.slice(0, 4)) - Number(person.birthday.slice(0, 4)) })));

/** Someone's birthday in the coming weeks, and how many days that is. */
export function soonBirthday(person: Person | null, now: string, ahead = 21) {
  const [next] = person ? birthdaysBetween([person], now, addDays(now, ahead)) : [];
  return next ? { ...next, days: daysBetween(now, next.day) } : null;
}

/** Days that call for an idea. */
export const isOccasion = (title: string) => /birthday|\bbday\b|anniversary|christmas|xmas|valentine|wedding|engagement|mother.?s day|father.?s day|graduation|housewarming|baby shower/i.test(title);
/** What to begin with when talking to Flow about a day like that, or about someone: "for Ben’s birthday". */
export const ideaStarters = (what: string) => [`Present ideas ${what}`, `Low-energy plans ${what}`, `Nearly free ideas ${what}`];
