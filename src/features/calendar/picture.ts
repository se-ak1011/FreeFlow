import { addDays, daysBetween, fromDay } from '../../lib/dates.ts';
import type { Tone } from '../../theme.ts';
import type { Entry } from './entries.ts';

/** Two weeks as a drawing. */
export const pictures = [{ value: 'road', label: 'Road' }, { value: 'wheel', label: 'Wheel' }, { value: 'wall', label: 'Wall' }] as const;
export type Picture = (typeof pictures)[number]['value'];
export const pictureOf = (value?: string): Picture => pictures.find((p) => p.value === value)?.value ?? 'wheel';

export const length = 14;
/** The two weeks that `day` is in, counted from today, so that today comes first. */
export const fortnightOf = (day: string, now: string) => {
  const first = addDays(now, Math.floor(daysBetween(now, day) / length) * length);
  return Array.from({ length }, (_, i) => addDays(first, i));
};

const short = (day: string) => fromDay(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const twoLabel = (days: string[]) => `${short(days[0])} to ${short(days[length - 1])}`;

/** What someone sees at once in a few words. The first that fits counts. */
const signs = [
  ['send', /^(post|publish|share|send)\b(?! office)/], ['gift', /birthday|present|gift|christmas|xmas|anniversary|valentine/], ['video', /\b(video|reel|tiktok|filming)\b|\bfilm (the|a|an|our|my|some|new)\b/], ['camera', /photo|picture|shoot\b/],
  ['send', /\b(posts?|newsletter|launch|instagram|facebook|story|stories)\b/], ['edit-3', /\b(write|writing|draft|caption|blog|sign|form|forms|letter)\b/],
  ['package', /parcel|package|order|deliver|stock|packag|post office/], ['truck', /\b(bins?|move|moving|van|collection|recycling)\b/], ['scissors', /hair|barber|nails|trim/],
  ['heart', /doctor|\bgp\b|dentist|hospital|clinic|nurse|midwife|scan|optician|appointment|medic|prescription|pharmacy|health|vet\b/],
  ['activity', /physio|gym|\brun\b|yoga|swim|pilates|exercise|training|football|\bmatch\b/], ['film', /film|movie|cinema|netflix|theatre/], ['music', /music|concert|\bgig\b|party|disco|danc|festival/],
  ['shopping-cart', /shopping|groceries|\bshop\b|supermarket|\bbuy\b/], ['book-open', /school|homework|nursery|class\b|lesson|study|course|exam|\bread\b|book club/],
  ['coffee', /coffee|breakfast|lunch|brunch|dinner|\btea\b|restaurant|meal|cook/], ['map', /walk|hike|trip|travel|flight|train\b|airport|holiday|hotel|museum/], ['sun', /beach|park|picnic|garden|camping|\bzoo\b/],
  ['credit-card', /\b(pay|bill|bills|rent|tax|invoice|invoices|bank|insurance)\b/], ['phone', /\b(call|ring|phone)\b/], ['tool', /repair|\bfix\b|\bmot\b|plumb|electric|\bboiler\b|\bdiy\b/],
  ['home', /clean|laundry|tidy|hoover|\bhouse\b|\bhome\b/], ['shopping-bag', /market|\bfair\b|\bstall\b|customer|client/], ['tag', /label|price|\bsale\b|offer/],
  ['briefcase', /\b(work|shift|meeting|meet the|office|interview)\b/], ['users', /family|friends|visit|mum|dad|grand|nan\b/],
] as const;
const plainSign = { event: 'calendar', task: 'check-square', todo: 'check-square', reminder: 'bell', money: 'credit-card', birthday: 'gift' } as const;
export type Sign = (typeof signs)[number][0] | (typeof plainSign)[keyof typeof plainSign];
export const signOf = ({ title, source }: Pick<Entry, 'title' | 'source'>): Sign =>
  source.kind === 'money' || source.kind === 'birthday' ? plainSign[source.kind] : signs.find(([, words]) => words.test(title.toLowerCase()))?.[0] ?? plainSign[source.kind];

/** The order in which tags, or kinds of things, get a shade of someone's own palette. */
const shades: Tone[] = ['violet', 'plum', 'periwinkle', 'aubergine', 'indigo', 'lilac'];
export const toneOfTag = (index: number) => shades[Math.max(0, index) % shades.length];
/** By tag. Where there is at most one, by what it is. */
export function toneOf(entry: Entry, tags: { id: string }[]): Tone {
  if (tags.length > 1) return entry.tag ? toneOfTag(tags.findIndex((t) => t.id === entry.tag!.id)) : 'lilac';
  const sign = signOf(entry);
  return toneOfTag(signs.findIndex(([name]) => name === sign) + 1);
}
/** What isn't an appointment is quieter: to-dos, reminders and payments at home. */
export const quiet = ({ source }: Pick<Entry, 'source'>) => source.kind === 'task' || source.kind === 'reminder' || source.kind === 'money';

/** Of today, what is still to come goes first. */
export const aheadFirst = (entries: Entry[], day: string, now: string, time: string) => {
  const over = (e: Entry) => day === now && e.to === now && /^\d/.test(e.time) && e.time.slice(0, 5) < time;
  return [...entries.filter((e) => !over(e)), ...entries.filter(over)];
};

/** The first thing that is still to come. `time` is now, as 'HH:MM'. */
export const nextUp = (entries: Entry[], first: string, now: string, time: string) =>
  entries.find((e) => e.to >= first && (e.from !== now || e.to > now || !/^\d/.test(e.time) || e.time.slice(0, 5) >= time));
