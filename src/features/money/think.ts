import { monthLabel } from '../../lib/dates.ts';
import { pounds, sum } from '../../lib/money.ts';
import type { Horizon, MoneyItem, Pot, Thought } from '../../lib/types.ts';
import { averageMonth, kindOf, targetPlan } from './plans.ts';
import { leftOver, targetText } from './targets.ts';

export const pageNames: Record<Horizon, string> = { present: 'Now', future: 'Later', generations: 'Long term' };
export interface Change { id: string; title: string; horizon: Horizon; monthly: number; /** "Now to Later", "£50 to £0 a month". */ said: string[] }
/** One thing said. What Flow suggests has already been checked and put in the app's own terms. */
export type Turn = { from: 'me'; text: string } | { from: 'flow'; thought: Thought; changes: Change[]; /** What was done with the suggestion. */ taken?: boolean };

export const targetsOf = (pots: Pot[]) => pots.filter((p) => p.target && !['debt', 'child'].includes(kindOf(p).group));
const refOf = (index: number) => `T${index + 1}`;

/** Whether it takes so long, or stands so still, that it's worth a thought. */
export function longWait(pot: Pot, free: number, now: string): boolean {
  const { share, months, needed } = targetPlan(pot.monthly ? pot : { ...pot, monthly: free }, now);
  return share < 1 && (months === null || months >= 12 || (needed ?? 0) > (pot.monthly || free));
}

/** Everything Flow gets to know, in words. Bills stay out of it: only their total is there. */
export function numbers(data: { items: MoneyItem[]; pots: Pot[]; business: { incoming: number; outgoing: number; tax: number } }, nameOf: (id: string) => string, now: string): string {
  const { items, pots, business } = data;
  const { incoming, outgoing } = averageMonth(items, now);
  const free = leftOver(items, pots, now);
  const round = (n: number) => pounds(Math.round(n));
  const cash = pots.filter((p) => kindOf(p).group === 'cash');
  const debts = pots.filter((p) => kindOf(p).group === 'debt' && p.balance);
  return [
    `Today: ${now} (${monthLabel(now.slice(0, 7))})`,
    incoming || outgoing ? `An average month: ${round(incoming)} comes in, ${round(outgoing)} goes out, not counting savings.` : 'What comes in and goes out isn’t filled in, so what they can afford is unknown.',
    `Going into savings: ${round(sum(pots.filter((p) => kindOf(p).group !== 'debt').map((p) => p.monthly)))} a month. Left over after that: ${round(free)} a month.`,
    business.incoming || business.outgoing ? `Their businesses this month, not counted above: ${round(business.incoming)} in, ${round(business.outgoing)} out, and ${round(business.tax)} of it is for tax.` : '',
    `Money they can reach quickly: ${round(sum(cash.map((p) => p.balance)))}, which includes what is in the targets below.${outgoing ? ` Three months of outgoings is ${round(outgoing * 3)}.` : ''}`,
    ...debts.map((p) => `They owe: ${p.title}, ${pounds(p.balance)} at ${p.growth}% a year, paying ${pounds(p.monthly)} a month.`),
    'Savings targets:',
    ...targetsOf(pots).map((p, i) => `${refOf(i)}: ${p.title}. Costs ${pounds(p.target!)}, ${pounds(p.balance)} saved, ${pounds(p.monthly)} a month goes in. Planned for: ${{ present: 'now', future: 'later', generations: 'the long term' }[p.horizon]}. ${p.target_on ? `Wanted by ${p.target_on}. ` : ''}${p.owner_id ? `Belongs to ${nameOf(p.owner_id)}. ` : 'Belongs to both. '}${targetText(p, free, now)}`),
  ].filter(Boolean).join('\n');
}

export const refFor = (pots: Pot[], id: string | null) => {
  const at = targetsOf(pots).findIndex((p) => p.id === id);
  return at < 0 ? null : refOf(at);
};

/** What a suggestion would change. Nothing at all if it doesn't add up, so nobody can accept a plan that can't work. */
export function changesFrom(suggestion: Thought['suggestion'], items: MoneyItem[], pots: Pot[], now: string): Change[] {
  const targets = targetsOf(pots);
  const list: Change[] = [];
  for (const { target, page, monthly: wanted } of suggestion?.changes ?? []) {
    const pot = targets.find((_, i) => refOf(i) === target);
    if (!pot || list.some((c) => c.id === pot.id)) return [];
    const monthly = wanted === null ? pot.monthly : Math.round(wanted * 100) / 100;
    if (!(monthly >= 0)) return [];
    const horizon = page ?? pot.horizon;
    const said = [
      horizon === pot.horizon ? '' : `${pageNames[pot.horizon]} → ${pageNames[horizon]}`,
      monthly === pot.monthly ? '' : `${pounds(pot.monthly)} → ${pounds(monthly)} a month`,
    ].filter(Boolean);
    if (said.length) list.push({ id: pot.id, title: pot.title, horizon, monthly, said });
  }
  const more = sum(list.map((c) => c.monthly - pots.find((p) => p.id === c.id)!.monthly));
  return more > leftOver(items, pots, now) ? [] : list;
}

/** The talk so far, as Flow gets it back. The last thirty things said are plenty. */
export const spoken = (turns: Turn[]) => turns.slice(-30).map((t) => (t.from === 'me' ? t : {
  from: t.from,
  text: [t.thought.reply, t.thought.question, t.changes.length ? `(You suggested: ${t.thought.suggestion!.why} ${t.changes.map((c) => `${c.title}: ${c.said.join(', ')}`).join('; ')}. ${t.taken ? 'They accepted it, and the numbers already show it.' : 'They have not accepted it.'})` : ''].filter(Boolean).join(' ').slice(0, 3000),
}));
