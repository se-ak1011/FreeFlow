import type { MoneyItem, Pot } from '../../lib/types.ts';
import { pounds, roughly } from '../../lib/money.ts';
import { yearlyCost } from './content.ts';

/** `growth` is only a first guess, which people can change. `invested`: can go down as well as up. */
export interface PotKind { value: string; label: string; group: 'cash' | 'later' | 'child' | 'debt'; growth: number; invested?: boolean; isa?: boolean }
export const potKinds: PotKind[] = [
  { value: 'current', label: 'Current account', group: 'cash', growth: 0 },
  { value: 'savings', label: 'Savings', group: 'cash', growth: 3 },
  { value: 'cash_isa', label: 'Cash ISA', group: 'cash', growth: 3, isa: true },
  { value: 'ss_isa', label: 'Stocks and shares ISA', group: 'later', growth: 5, invested: true, isa: true },
  { value: 'lisa', label: 'Lifetime ISA', group: 'later', growth: 3, isa: true },
  { value: 'investments', label: 'Stocks and funds', group: 'later', growth: 5, invested: true },
  { value: 'pension', label: 'Pension', group: 'later', growth: 5, invested: true },
  { value: 'home', label: 'Our home', group: 'later', growth: 2 },
  { value: 'junior_isa', label: 'Junior ISA', group: 'child', growth: 5, invested: true },
  { value: 'child_savings', label: 'Savings for a child', group: 'child', growth: 3 },
  { value: 'junior_pension', label: 'Child’s pension', group: 'child', growth: 5, invested: true },
  { value: 'debt', label: 'Loan or credit card', group: 'debt', growth: 20 },
  { value: 'mortgage', label: 'Mortgage', group: 'debt', growth: 4.5 },
];
export const kindOf = (pot: Pick<Pot, 'kind'>) => potKinds.find((k) => k.value === pot.kind) ?? potKinds[1];

/** UK rules, tax year 2026/27. */
export const rules = {
  isa: 20_000, lisa: 4_000, lisaBonus: 0.25, juniorIsa: 9_000, cashIsaFrom2027: 12_000, cashIsaChanges: '2027-04-06',
  inheritance: 325_000, homeToChildren: 175_000,
};
/** What the Bank of England aims for. */
export const inflation = 2;
/** How far a cautious and a hopeful guess are from the expected growth of investments: 2, 5 and 8%, as in pension forecasts. */
const spread = 3;

/** What goes in each month, with the government's bonus for a Lifetime ISA. */
export const monthlyIn = (pot: Pick<Pot, 'kind' | 'monthly'>) =>
  pot.monthly + (pot.kind === 'lisa' ? (Math.min(pot.monthly * 12, rules.lisa) * rules.lisaBonus) / 12 : 0);

const perMonth = (yearly: number) => (1 + yearly / 100) ** (1 / 12) - 1;
/** What an amount becomes with something added at the end of every month. */
export function grown(balance: number, monthly: number, growth: number, months: number): number {
  const rate = perMonth(growth);
  const factor = (1 + rate) ** months;
  return balance * factor + monthly * (rate ? (factor - 1) / rate : months);
}

/** What a pot is worth after some months. A debt counts below zero, until it is paid off. */
export function potAfter(pot: Pot, months: number, shift = 0): number {
  const kind = kindOf(pot);
  if (kind.group === 'debt') return Math.min(0, -grown(pot.balance, -pot.monthly, pot.growth, months));
  return grown(pot.balance, monthlyIn(pot), Math.max(0, pot.growth + (kind.invested ? shift : 0)), months);
}
export const worth = (pots: Pot[]) => pots.reduce((all, p) => all + potAfter(p, 0), 0);
/** What you could spend one day: not the home you live in, its mortgage, or what is for the children. */
export const spendable = (pots: Pot[]) => pots.filter((p) => kindOf(p).group !== 'child' && p.kind !== 'home' && p.kind !== 'mortgage');

export interface Extra { now: number; monthly: number }
export interface Point { year: number; low: number; likely: number; high: number; paid: number }
/** Year by year, with something extra invested. `today`: in what money buys now, so without the rise in prices. */
export function outlook(pots: Pot[], years: number, extra: Extra, inTodaysMoney: boolean): Point[] {
  const added = (months: number, shift: number) => grown(extra.now, extra.monthly, 5 + shift, months);
  return Array.from({ length: years + 1 }, (_, year) => {
    const months = year * 12;
    const prices = inTodaysMoney ? (1 + inflation / 100) ** year : 1;
    const at = (shift: number) => (pots.reduce((all, p) => all + potAfter(p, months, shift), 0) + added(months, shift)) / prices;
    // Money put in, without any growth. Debts are paid off as planned.
    const paid = pots.reduce((all, p) => all + (kindOf(p).group === 'debt' ? potAfter(p, months) : p.balance + p.monthly * months), 0) + extra.now + extra.monthly * months;
    return { year, low: at(-spread), likely: at(0), high: at(spread), paid: paid / prices };
  });
}

const running = (items: MoneyItem[], now: string) => items.filter((i) => i.repeats !== 'once' && i.starts_on <= now && (!i.ends_on || i.ends_on >= now));
/** An average month, from everything that comes back. Items that start later don't count yet. Savings are not a cost. */
export function averageMonth(items: MoneyItem[], now: string) {
  const of = (some: MoneyItem[]) => running(some, now).reduce((all, i) => all + yearlyCost(i), 0) / 12;
  return {
    incoming: of(items.filter((i) => i.direction === 'in')),
    outgoing: of(items.filter((i) => i.direction === 'out' && i.category !== 'savings')),
    saving: of(items.filter((i) => i.direction === 'out' && i.category === 'savings')),
  };
}

/** How much money could pay the outgoings for good, when this share of it is used each year. */
export const enoughFor = (monthly: number, share: number) => (monthly * 12 * 100) / share;

/** Years until the pots hold `amount` in today's money, or null if that takes over sixty. */
export function yearsUntil(pots: Pot[], amount: number, extra: Extra = { now: 0, monthly: 0 }): number | null {
  const at = outlook(pots, 60, extra, true).find((p) => p.likely >= amount);
  return at ? at.year : null;
}

/** Whole months from one day to another. */
export const monthsBetween = (from: string, to: string) => {
  const [a, b] = [from, to].map((d) => d.split('-').map(Number));
  return Math.max(0, (b[0] - a[0]) * 12 + b[1] - a[1] - (b[2] < a[2] ? 1 : 0));
};

/** For a savings target: when it is reached at this pace, and what it takes each month to be on time. */
export function targetPlan(pot: Pot, now: string): { share: number; months: number | null; needed: number | null } {
  const target = pot.target ?? 0;
  let months: number | null = null;
  for (let m = 0; m <= 720 && months === null; m++) if (potAfter(pot, m) >= target) months = m;
  const left = pot.target_on ? monthsBetween(now, pot.target_on) : 0;
  const short = left ? target - grown(pot.balance, 0, pot.growth, left) : 0;
  return { share: target ? Math.min(1, pot.balance / target) : 0, months, needed: left ? Math.max(0, Math.ceil(short / grown(0, 1, pot.growth, left))) : null };
}

export interface Idea { id: string; title: string; text: string; link?: string }
const rounded = (amount: number) => pounds(Math.round(amount));

/** Things worth looking at, most pressing first. General rules of thumb, worked out from what is filled in. */
export function ideas(items: MoneyItem[], pots: Pot[], now: string): Idea[] {
  const { incoming, outgoing, saving } = averageMonth(items, now);
  const into = pots.reduce((all, p) => all + p.monthly, 0);
  const list: Idea[] = [];
  const has = (kind: string) => pots.some((p) => p.kind === kind);
  if (incoming && outgoing > incoming) list.push({ id: 'short', title: `${rounded(outgoing - incoming)} short each month`, text: 'Outgoing is more than incoming. Subscriptions are the quickest to stop, and energy, phone and insurance are worth comparing.', link: 'https://www.moneyhelper.org.uk/en/everyday-money/budgeting/beginners-guide-to-managing-your-money' });
  for (const debt of pots.filter((p) => p.kind === 'debt' && p.balance && p.growth >= 8)) {
    list.push({ id: `debt-${debt.id}`, title: `Pay off ${debt.title} first`, text: `At ${debt.growth}% it costs about ${rounded((debt.balance * debt.growth) / 100)} a year. Few investments can be expected to beat that.`, link: 'https://www.moneyhelper.org.uk/en/money-troubles/dealing-with-debt/help-if-youre-struggling-with-debt' });
  }
  const ready = pots.filter((p) => kindOf(p).group === 'cash').reduce((all, p) => all + p.balance, 0);
  if (outgoing && ready < outgoing * 3) {
    list.push({ id: 'net', title: 'Build a safety net', text: `Three months of outgoings is ${rounded(outgoing * 3)}. You have ${rounded(ready)} that you can reach quickly. This usually comes before investing.`, link: 'https://www.moneyhelper.org.uk/en/savings/types-of-savings/emergency-savings-how-much-is-enough' });
  }
  const free = incoming - outgoing - Math.max(saving, into);
  if (incoming && free >= 25) list.push({ id: 'free', title: `${rounded(free)} a month has no plan yet`, text: `Invested for 20 years at 5%, that could become about ${roughly(grown(0, free, 5, 240))}, before rising prices. It can also be less: investments go up and down.` });
  const isaKinds = pots.filter((p) => kindOf(p).isa);
  const owners = [...new Set(isaKinds.map((p) => p.owner_id))].filter(Boolean);
  if (owners.some((o) => isaKinds.filter((p) => p.owner_id === o).reduce((all, p) => all + p.monthly * 12, 0) > rules.isa)) {
    list.push({ id: 'over', title: 'Over the ISA limit', text: `One person can put ${pounds(rules.isa)} a tax year into all their ISAs together. Your plan goes over that.`, link: 'https://www.gov.uk/individual-savings-accounts' });
  }
  if (outgoing && ready > outgoing * 12) list.push({ id: 'cash', title: 'A lot of it is in cash', text: 'You have over a year of outgoings in cash. Money you won’t need for five years or more has usually grown more when invested, with ups and downs on the way.', link: 'https://www.moneyhelper.org.uk/en/savings/investing/thinking-about-investing-make-sure-you-understand-the-risks' });
  if (has('investments')) list.push({ id: 'shelter', title: 'Move investments into an ISA', text: `Growth and dividends inside an ISA are free of tax. Each of you can put in ${pounds(rules.isa)} every tax year, which starts on 6 April.`, link: 'https://www.gov.uk/individual-savings-accounts' });
  if (!has('pension')) list.push({ id: 'pension', title: 'Add your pensions', text: 'Many employers put in more if you do, and tax relief comes on top. Old jobs may have left a pension behind too.', link: 'https://www.gov.uk/find-pension-contact-details' });
  if (has('savings') || has('cash_isa')) {
    list.push({ id: 'cashisa', title: now < rules.cashIsaChanges ? 'Cash ISAs change in April 2027' : 'The limit for cash ISAs', text: `${now < rules.cashIsaChanges ? 'From 6 April 2027, people' : 'People'} under 65 can put ${pounds(rules.cashIsaFrom2027)} a year into cash ISAs. The limit for all ISAs together stays ${pounds(rules.isa)}.`, link: 'https://www.gov.uk/individual-savings-accounts' });
  }
  if (!has('lisa')) list.push({ id: 'lisa', title: 'A first home, or later in life', text: `Between 18 and 39 you can open a Lifetime ISA: up to ${pounds(rules.lisa)} a year, with 25% added. Taking it out for anything else before 60 costs 25%, so you’d get back less than you put in.`, link: 'https://www.gov.uk/lifetime-isa' });
  return list;
}

/** What makes life easier for the family after you. */
export const steps: { id: string; title: string; text: string; link?: string }[] = [
  { id: 'will', title: 'A will for each of us', text: 'Without one the law decides who inherits, and partners who aren’t married don’t inherit automatically.', link: 'https://www.gov.uk/make-will' },
  { id: 'guardians', title: 'Who looks after the children', text: 'You can name guardians in your wills.', link: 'https://www.gov.uk/make-will' },
  { id: 'pension', title: 'Who gets our pensions', text: 'Tell each pension provider. A will usually doesn’t cover pensions.' },
  { id: 'life', title: 'Life insurance', text: 'Enough to keep the home and the outgoings going. Check what your work already gives you.' },
  { id: 'attorney', title: 'Lasting power of attorney', text: 'So that someone you trust can decide if you can’t.', link: 'https://www.gov.uk/power-of-attorney' },
  { id: 'papers', title: 'Where everything is', text: 'A list of accounts, policies and people to call. Don’t write down passwords.' },
];
