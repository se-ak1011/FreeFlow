import { addDays, addMonths, monthLabel, today } from '../../lib/dates.ts';
import { pounds, sum } from '../../lib/money.ts';
import type { Business, Consult, FlowAction, PlanPart, Source } from '../../lib/types.ts';
import { paymentDates } from '../money/schedule.ts';
import type { Step } from '../flow/steps.ts';
import type { PageDraft } from './api.ts';
import { stages } from './content.ts';
import { claimable, taxPot } from './tax.ts';

/** The parts of a business plan, in the order that makes sense to fill them in. */
export const planParts: { value: PlanPart; label: string; asks: string }[] = [
  { value: 'idea', label: 'The idea', asks: 'What is it, and why you?' },
  { value: 'customers', label: 'Who it’s for', asks: 'Who needs this most?' },
  { value: 'offer', label: 'What you sell', asks: 'What do they get, and for how much?' },
  { value: 'others', label: 'Who else does it', asks: 'And what is different about yours?' },
  { value: 'reach', label: 'How people find you', asks: 'Where are they already?' },
  { value: 'money', label: 'The money', asks: 'What does it cost, and what comes in?' },
  { value: 'steps', label: 'First steps', asks: 'What comes first, second and third?' },
];
export const partName = (part: PlanPart | 'research' | null) => planParts.find((p) => p.value === part)?.label ?? 'Research';
export const partOf = (business: Business, part: PlanPart) => business.business_pages.find((p) => p.part === part);

/** What someone can let Flow use as a consultant. All of it until they say otherwise. */
export const uses = [{ value: 'photos', label: 'Photos and logo' }, { value: 'money', label: 'Income and expenses' }, { value: 'web', label: 'The internet' }] as const;
export type Use = (typeof uses)[number]['value'];
export const usesOf = (chosen?: string[]): Use[] => uses.map((u) => u.value).filter((u) => !chosen || chosen.includes(u));

const newest = 6;
/** The logo and the newest photos, with what is known about them. */
export const picturesOf = ({ logo_path, business_photos }: Business) => [
  ...(logo_path ? [{ path: logo_path, label: 'The logo' }] : []),
  ...business_photos.slice(0, newest).map((p) => ({ path: p.path, label: `Photo of ${p.created_at.slice(0, 10)}${p.caption ? `: ${p.caption}` : ''}` })),
];

const line = (text: string, most: number) => { const t = text.replace(/\s+/g, ' ').trim(); return t.length > most ? `${t.slice(0, most)}…` : t; };
const list = (title: string, lines: string[], most: number) => (lines.length ? [`${title}:`, ...lines.slice(0, most).map((l) => `- ${l}`), ...(lines.length > most ? [`- and ${lines.length - most} more`] : [])] : [`${title}: none.`]);

/** The whole business in words, as Flow gets it. */
export function describeBusiness(b: Business, may: Use[], on: PlanPart | null, now = today()): string {
  const pot = taxPot(b.business_entries, b.tax_rate, now);
  const months = [-5, -4, -3, -2, -1, 0].map((n) => addMonths(now.slice(0, 7), n));
  const planned = b.business_events.flatMap((e) => {
    const next = e.repeats === 'once' ? ((e.end_date ?? e.event_date) >= now ? e.event_date : undefined) : paymentDates({ repeats: e.repeats, starts_on: e.event_date, ends_on: e.repeats_until }, now, addDays(now, 366))[0];
    return next ? [`${next}: ${line(e.title, 120)}${e.repeats === 'once' ? '' : `, repeats ${e.repeats}`}${e.description ? ` (${line(e.description, 200)})` : ''}`] : [];
  }).sort();
  const out = b.business_entries.filter((e) => e.direction === 'out');
  const spent = [...new Set(out.map((e) => e.category))].map((c) => `${c} ${pounds(sum(out.filter((e) => e.category === c).map(claimable)))}`);
  const research = b.business_pages.filter((p) => !p.part);
  return [
    `Today: ${now}.`,
    `The business: ${b.name}. Stage: ${stages.find((s) => s.value === b.stage)?.label}. ${b.owner_id ? 'It belongs to the reader alone.' : 'It belongs to the reader and their partner together.'}`,
    b.about ? `About it: ${b.about}` : 'Nothing is written about it yet.',
    '', '== The plan so far ==',
    ...planParts.map(({ value, label }) => `${value} (${label}): ${partOf(b, value)?.body ?? 'empty'}`),
    on ? `The reader opened this to work on: ${on}.` : '',
    '', ...list('Research they kept', research.map((r) => `${r.title}, ${r.created_at.slice(0, 10)}: ${line(r.body, 1500)}`), 8),
    '', ...list('To do', b.business_tasks.filter((t) => !t.completed_at).map((t) => `${line(t.title, 150)}${t.due_on ? `, due ${t.due_on}` : ''}${t.description ? ` (${line(t.description, 200)})` : ''}`), 40),
    ...list('Done', b.business_tasks.filter((t) => t.completed_at).map((t) => line(t.title, 100)), 20),
    ...list('Planned', planned, 20),
    '', ...(may.includes('money') ? [
      `This tax year: ${pounds(pot.income)} earned, ${pounds(pot.expenses)} of expenses to claim, ${pounds(pot.profit)} profit, ${pounds(pot.pot)} to have put aside for tax at ${b.tax_rate}%.${pot.waiting ? ` Still to be paid by others: ${pounds(pot.waiting)}.` : ''}`,
      ...list('The last six months', months.map((m) => {
        const of = (direction: 'in' | 'out') => pounds(sum(b.business_entries.filter((e) => e.direction === direction && e.happened_on.startsWith(m) && (direction === 'out' || e.paid)).map((e) => e.amount)));
        return `${monthLabel(m)}: ${of('in')} in, ${of('out')} out`;
      }), 6),
      ...list('What came in, newest first', b.business_entries.filter((e) => e.direction === 'in').map((e) => `${e.happened_on}: ${line(e.title, 80)}, ${pounds(e.amount)}${e.paid ? '' : ', not paid yet'}`), 25),
      spent.length ? `Expenses so far, the business share: ${spent.join('; ')}.` : 'No expenses yet.',
    ] : ['Flow may not look at the income and expenses.']),
    may.includes('photos') ? (b.business_photos.length > newest ? `The newest ${newest} of ${b.business_photos.length} photos are included.` : b.business_photos.length || b.logo_path ? 'Its photos are included.' : 'There are no photos yet.') : 'Flow may not look at the photos.',
  ].filter((l, i, all) => l || all[i + 1]).join('\n').slice(0, 95_000);
}

/** Something to keep, with how it was before, so that it can go back. */
export interface Keep { page: PageDraft; state: 'open' | 'done'; made?: string; before: PageDraft | null }
/** One thing said, with what the app made of what Flow offers. */
export type ConsultTurn = { from: 'me'; text: string } | { from: 'flow'; said: Consult; keep: Keep[]; steps: Step[]; at?: string };

/** What Flow offers to keep. Pages it found earlier in the talk go with research that is only written down now. */
export function keepsFrom(said: Consult, before: ConsultTurn[], business: Business): Keep[] {
  const last = [...before].reverse().flatMap((t): Source[][] => (t.from === 'flow' && t.said.sources.length ? [t.said.sources] : []))[0] ?? [];
  return said.keep.slice(0, 3).flatMap((k): Keep[] => {
    const body = k.body.trim().slice(0, 10_000);
    const part = k.part === 'research' ? null : k.part;
    const old = part ? partOf(business, part) : undefined;
    if (!body || old?.body === body) return [];
    const sources = said.sources.length || part ? said.sources : last;
    return [{ page: { business_id: business.id, part, title: part ? '' : k.title.trim().slice(0, 200) || 'Research', body, sources }, state: 'open', before: null }];
  });
}

/** A to-do that Flow offers, as an action the app knows how to do. It always waits for a tap. */
export const todoAction = ({ title, details, day, urgency }: Consult['todos'][number], now = today()): FlowAction => ({
  does: 'add', kind: 'todo', ref: null, title, details, day: day && day >= now ? day : null, time: null, until: null, days: null, who: null, repeats: null, urgency, clear: [], meal: null, items: [], easy: null, sure: false,
});

/** The talk so far, as Flow gets it back. What is kept is in the plan already, so only the rest is repeated. */
export const spokenTo = (turns: ConsultTurn[]) => turns.slice(-30).map((t) => (t.from === 'me' ? t : {
  from: t.from,
  text: [t.said.reply, t.said.question,
    ...t.keep.map((k) => (k.state === 'done' ? `(They kept what you wrote for ${partName(k.page.part)}.)` : `(You offered this for ${partName(k.page.part)}, and they haven’t kept it: ${k.page.body.slice(0, 2000)})`)),
    ...t.steps.map((s) => `(To-do "${s.title}": ${s.state === 'done' ? 'added' : 'offered, not added'}.)`),
    t.said.sources.length ? `(From: ${t.said.sources.map((s) => s.title).join('; ')}.)` : ''].filter(Boolean).join('\n').slice(0, 8000),
}));
