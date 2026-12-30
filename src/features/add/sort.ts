import { addDays, daysBetween, fromDay } from '../../lib/dates.ts';
import type { Repeats } from '../../lib/types.ts';
import type { Minute } from '../day/plan.ts';

/** What can be added from one line. The last three belong to a business. */
export type Kind = 'todo' | 'event' | 'buy' | 'money' | 'note' | 'sticky' | 'timer' | 'journal' | 'goal' | 'job' | 'work' | 'plan' | 'entry';
/** What someone was looking at when they started typing: that is what it is, unless the words say otherwise. */
export interface Aim { kind: Kind; /** What someone wrote already. */ text?: string; /** A to-do from here is for that day, unless someone says otherwise. */ on?: boolean; /** What someone can choose from there, if that isn't everything. */ only?: Kind[]; day?: string; minute?: Minute; who?: string | null }
export interface Understood {
  kind: Kind; title: string; day: string | null; minute: Minute | null;
  /** The time someone tapped. A to-do only takes it if they say so: most of them fit in anywhere. */ offer: Minute | null;
  /** By that day, not on it. */ by: boolean;
  amount: number | null; direction: 'in' | 'out'; repeats: Repeats;
  /** Of a timer, in minutes. */ length: number | null;
  /** Things to buy: several can be on one line. */ items: string[];
}

const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const month = `(${months.join('|')})[a-z]*`;
const occasions = /\b(appointment|appt|dentist|doctors?|gp|hospital|scan|physio|optician|vet|party|birthday|wedding|meeting|interview|dinner|lunch|brunch|breakfast|date night|gig|concert|cinema|film|theatre|show|holiday|trip|flight|train|visit|class|lesson|training|match|haircut|nails|playdate|parents evening|school play|coffee with|drinks with|market|fair)\b/i;
/** Something to do about an occasion, not the occasion. */
const doing = /^(?:please )?(?:call|ring|phone|text|email|e-mail|message|ask|tell|remind|book|rebook|cancel|confirm|pay|find|send|write|prepare|prep|pack|plan|sort|organi[sz]e|register|sign up|get ready|wrap)\b/i;
const foods = new Set('milk,cream,yoghurt,yogurt,butter,cheese,eggs,egg,juice,water,wine,beer,ketchup,mayo,jam,honey,beans,tuna,meat,mince,beef,steak,chicken,sausages,ham,bacon,fish,salmon,bread,rolls,wraps,bananas,banana,apples,oranges,lemons,lemon,grapes,strawberries,berries,tomatoes,potatoes,onions,onion,garlic,carrots,peppers,cucumber,lettuce,salad,broccoli,mushrooms,avocado,pasta,rice,noodles,flour,sugar,salt,pepper,oil,cereal,oats,crisps,biscuits,chocolate,cake,pizza,chips,peas,sweetcorn,tea,coffee,nappies,wipes,toilet roll,loo roll,kitchen roll,toothpaste,shampoo,soap,washing powder,washing up liquid,bin bags,cat food,dog food'.split(','));
const isFood = (item: string) => foods.has(item.toLowerCase().replace(/^(some|a|an|the|more|\d+x?|x\d+)\s+/, '').trim());
/** What makes a day the last one. */
const until = new RegExp(`\\b(?:by|due|deadline)\\s+(?:by |on )?(?:the |this |next )?(?:\\d|today|tonight|tomorrow|tmrw|week\\b|${[...weekdays.map((d) => d.slice(0, 3)), ...months].join('|')})`, 'i');
const comesIn = /\b(salary|wages?|payslip|pay day|payday|refund|paid me|got paid|benefits?|child benefit|universal credit|pip|commission|sold|sale|income|invoice)\b/i;
const atWork: Partial<Record<Kind, Kind>> = { todo: 'work', event: 'plan', money: 'entry', buy: 'work' };

/** The next time that it is this day of the week, today excluded. */
const coming = (weekday: number, today: string) => addDays(today, ((weekday - fromDay(today).getDay() + 6) % 7) + 1);
const pad = (n: number) => String(n).padStart(2, '0');
function dateOf(day: number, name: string, today: string): string | null {
  const at = months.indexOf(name.slice(0, 3).toLowerCase()) + 1;
  const year = Number(today.slice(0, 4));
  const real = (y: number) => { const d = new Date(y, at - 1, day); return d.getMonth() === at - 1 ? `${y}-${pad(at)}-${pad(day)}` : null; };
  const one = real(year);
  return one && one < today ? real(year + 1) : one;
}

/** Reads one line the way someone would say it: what it is, when, and how much. Nothing leaves the phone. */
export function understand(text: string, { today, now, aim, chosen, partner }: {
  today: string; now: Minute; aim: Aim; /** Someone said what it is themselves. */ chosen?: Kind | null; partner?: string;
}): Understood {
  let rest = ` ${text.replace(/\s+/g, ' ').trim()} `;
  const take = (what: RegExp) => { const m = what.exec(rest); if (m) rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`; return m; };
  const business = aim.kind === 'work' || aim.kind === 'plan' || aim.kind === 'entry';
  const whole = text.trim();

  const isTimer = chosen ? chosen === 'timer' : /\btimer\b/i.test(rest) || aim.kind === 'timer';
  let length: number | null = null;
  if (isTimer) {
    const [h, m] = [take(/\b(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b/i), take(/\b(\d+)\s*(?:m|mins?|minutes?)\b/i)];
    const bare = h || m ? null : take(/\b(\d{1,3})\b/);
    const total = Math.round((h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0) + (bare ? Number(bare[1]) : 0));
    length = total > 0 && total < 24 * 60 ? total : null;
    take(/\b(?:set |start )?(?:an? |the )?timer\b/i); take(/^\s*for\b/i); take(/\bof\s*$/i);
  }

  const cash = isTimer ? null : take(/£\s?(\d[\d,]*(?:\.\d{1,2})?)/) ?? take(/\b(\d[\d,]*(?:\.\d{1,2})?)\s?(?:pounds|quid)\b/i);
  const amount = cash ? Number(cash[1].replaceAll(',', '')) : null;
  const often = amount === null ? null : take(/\b(?:(?:every|a|per|each) (week|month|year)|(weekly|monthly|yearly))\b/i);
  const word = (often?.[1] ?? often?.[2] ?? '').toLowerCase();
  const repeats: Repeats = word.startsWith('week') ? 'weekly' : word.startsWith('month') ? 'monthly' : word.startsWith('year') ? 'yearly' : 'once';

  let minute: Minute | null = null;
  let day: string | null = null;
  if (!isTimer) {
    const half = (hour: number, sign?: string) => (sign ? (hour % 12) + (sign.toLowerCase() === 'pm' ? 12 : 0) : hour);
    const full = take(/\s(?:at |@ ?|from )?(\d{1,2}):(\d{2})\s*(am|pm)?(?=[\s,.!]|$)/i) ?? take(/\s(?:at |@ ?|from )(\d{1,2})\.(\d{2})\s*(am|pm)?(?=[\s,!]|$)/i);
    const short = full ? null : take(/\s(?:at |@ ?|from )?(\d{1,2}) ?(am|pm)\b/i);
    const said = full || short ? null : take(/\s(?:at|@) ?(\d{1,2})(?=[\s,.!]|$)/i);
    if (full) minute = half(Number(full[1]), full[3]) * 60 + Number(full[2]);
    else if (short) minute = half(Number(short[1]), short[2]) * 60;
    else if (said) { const h = Number(said[1]); minute = (h < 8 ? h + 12 : h) * 60; }
    else if (take(/\s(?:at )?(noon|midday)\b/i)) minute = 12 * 60;
    if (minute !== null && minute >= 24 * 60) minute = null;

    const inDays = take(/\bin (\d{1,3}|a) (days?|weeks?)\b/i);
    const dated = inDays ? null : take(new RegExp(`\\b(?:on |by )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${month}\\b`, 'i'));
    const american = inDays || dated ? null : take(new RegExp(`\\b(?:on |by )?${month} (\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i'));
    if (inDays) day = addDays(today, (inDays[1].toLowerCase() === 'a' ? 1 : Number(inDays[1])) * (/^w/i.test(inDays[2]) ? 7 : 1));
    else if (dated) day = dateOf(Number(dated[1]), dated[2], today);
    else if (american) day = dateOf(Number(american[2]), american[1], today);
    else if (take(/\b(?:for |by )?(?:tomorrow|tmrw|tomoz)\b/i)) day = addDays(today, 1);
    else if (take(/\b(?:for |by )?(?:today|tonight)\b/i)) day = today;
    else {
      const named = take(new RegExp(`\\b(?:on |by |this |next |for )?(${weekdays.join('|')})\\b`, 'i')) ?? take(/\b(?:on |by |this |next )?(mon|tues?|weds?|thurs?|thur|fri)\b/i) ?? take(/\b(?:by |this |next )(sat|sun)\b/i) ?? take(/\s(?:on )?(sat|sun)(?=\s*$)/i);
      if (named) day = coming(weekdays.findIndex((w) => w.startsWith(named[1].toLowerCase().slice(0, 3))), today);
      else if (take(/\bnext week\b/i)) day = addDays(today, 7);
    }
    // Only an hour: the next time it is that late. "At 8" after eight in the morning is this evening.
    if (minute !== null && !day && !aim.day) {
      if (said && minute <= now && minute < 12 * 60 && minute + 12 * 60 > now) minute += 12 * 60;
      day = minute > now ? today : addDays(today, 1);
    }
  }

  const clean = rest.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim().replace(/^[,.;:\-\s]+|[,;:\-\s]+$/g, '').replace(/\s(?:on|at|by|for|from|due|due by|deadline)$/i, '').trim();
  const shop = /^(?:we |i )?(?:need to |need |must )?(?:buy|get|order|pick up|need)\s+(.+)$/i.exec(clean);
  const goods = (shop && /\bbuy\b/i.test(clean.split(' ').slice(0, 4).join(' ')) ? shop[1] : shop && split(shop[1]).every(isFood) ? shop[1] : null) ?? (split(clean).every(isFood) ? clean : null);
  const partners = partner ? new RegExp(`^(?:tell|ask|remind|note (?:for|to)|@)\\s*${partner.replace(/[^\p{L}\p{N} ]/gu, '.')}\\b[\\s,:]*(?:to |that )?`, 'iu') : null;

  const guess = (): Kind => {
    if (isTimer) return 'timer';
    if (/^(?:quick )?note\b(?! (?:for|to))/i.test(whole)) return 'note';
    if (partners?.test(whole)) return 'sticky';
    // These are for whole sentences, so nothing in them is taken for something else.
    if (aim.kind === 'note' || aim.kind === 'journal' || aim.kind === 'sticky' || aim.kind === 'goal' || aim.kind === 'job') return aim.kind;
    const plain: Kind | null = amount !== null ? 'money' : goods && whole ? 'buy' : occasions.test(clean) && !doing.test(clean) && (day || minute !== null || aim.day) ? 'event' : null;
    return (business ? plain && atWork[plain] : plain) ?? aim.kind;
  };
  const kind = chosen ?? guess();
  const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const words = kind === 'note' ? whole.replace(/^(?:quick )?note\b[\s:,-]*(?=\S)/i, '') : kind === 'sticky' ? (partners ? whole.replace(partners, '') : whole) : kind === 'journal' || kind === 'goal' || kind === 'job' ? whole : clean;
  const dated = kind === 'event' || kind === 'plan';
  return {
    kind, title: upper(words), amount, repeats, length,
    direction: comesIn.test(whole) || /\+\s?£/.test(whole) ? 'in' : 'out',
    day: day ?? (dated ? aim.day : null) ?? (dated || kind === 'money' || kind === 'entry' ? today : null),
    minute: minute ?? (dated ? aim.minute : null) ?? null, by: day !== null && minute === null && until.test(whole), offer: aim.minute ?? null,
    items: kind === 'buy' ? split(goods ?? shop?.[1] ?? clean).map(upper) : [],
  };
}

/** Milk, eggs and bread are three things. Mac and cheese is one. */
function split(line: string): string[] {
  const parts = line.split(/[,;\n]/).map((p) => p.trim()).filter(Boolean);
  return parts.flatMap((p) => { const both = p.split(/\s+and\s+|\s*&\s*/i).map((b) => b.replace(/^and\s+/i, '').trim()).filter(Boolean); return parts.length > 1 || both.every(isFood) ? both : [p]; });
}

/** Whether there is enough to save. */
export const ready = (u: Understood) => (u.kind === 'timer' ? u.length !== null : u.kind === 'buy' ? u.items.length > 0 : Boolean(u.title.trim()) && ((u.kind !== 'money' && u.kind !== 'entry') || (u.amount ?? 0) > 0));

/** "Today 15:30", as short as it can be said. */
export function whenText(day: string | null, minute: Minute | null, today: string): string {
  const time = minute === null ? '' : `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
  if (!day) return time || 'No date';
  const away = daysBetween(today, day);
  if (!time && away < 0) return 'Overdue';
  const name = away === 0 ? 'Today' : away === 1 ? 'Tomorrow' : fromDay(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return time ? `${name} ${time}` : name;
}
