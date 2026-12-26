import type { Bridge, Danger } from '../../lib/types.ts';

/**
 * Where a bridge stands for this person. `waiting` and `stuck` never say what the other did or why:
 * they look the same whether the other hasn't written, something went wrong, or safety came first.
 */
export type BridgeStage = 'write' | 'waiting' | 'stuck' | 'done';
export function bridgeStage(bridge: Bridge, me: string): BridgeStage {
  if (bridge.finished_at && bridge.result) return 'done';
  if (!bridge.bridge_sides[0]?.sent_at) return 'write';
  // Whoever started it waits, once their side was fine. The other one's side should have finished it.
  return bridge.created_by === me && bridge.opened_at ? 'waiting' : 'stuck';
}

export interface Helpline { name: string; number: string; when: string; about: string; for: Danger[] }
/** Checked on 26 December 2026 with the organisations themselves, GOV.UK, the NHS and mygov.scot. Never let Flow write a number. */
export const helplines: Helpline[] = [
  { name: 'National Domestic Abuse Helpline', number: '0808 2000 247', when: 'Day and night', about: 'England. Also if you’re not sure it counts.', for: ['violence', 'control', 'sexual'] },
  { name: 'Domestic Abuse and Forced Marriage Helpline', number: '0800 027 1234', when: 'Day and night', about: 'Scotland.', for: ['violence', 'control', 'sexual'] },
  { name: 'Live Fear Free', number: '0808 80 10 800', when: 'Day and night', about: 'Wales.', for: ['violence', 'control', 'sexual'] },
  { name: 'Domestic and Sexual Abuse Helpline', number: '0808 802 1414', when: 'Day and night', about: 'Northern Ireland.', for: ['violence', 'control', 'sexual'] },
  { name: 'Men’s Advice Line', number: '0808 801 0327', when: 'On weekdays', about: 'For men.', for: ['violence', 'control', 'sexual'] },
  { name: 'Galop', number: '0800 999 5428', when: 'On weekdays', about: 'For LGBT+ people.', for: ['violence', 'control', 'sexual'] },
  { name: 'Rape and Sexual Abuse Support Line', number: '0808 500 2222', when: 'Day and night', about: 'England and Wales, from 16 years.', for: ['sexual'] },
  { name: 'Samaritans', number: '116 123', when: 'Day and night', about: 'When it’s all too much, whatever it is.', for: ['self_harm', 'violence', 'control', 'sexual', 'child'] },
  { name: 'NSPCC', number: '0808 800 5000', when: 'On weekdays, in the daytime', about: 'If you’re worried about a child.', for: ['child'] },
  { name: 'Childline', number: '0800 1111', when: 'Day and night', about: 'For children and young people themselves.', for: ['child'] },
  { name: 'Respect', number: '0808 802 4040', when: 'On weekdays', about: 'If you’re worried about how you treat your partner.', for: [] },
];
/** The ones that fit, the most specific first. */
export const linesFor = (dangers: Danger[]) => {
  const fit = (line: Helpline) => line.for.filter((d) => dangers.includes(d)).length / (line.for.length || 1);
  return helplines.filter((l) => fit(l) > 0).sort((a, b) => fit(b) - fit(a));
};

/** What someone at risk reads, without saying what it rests on. Written here and not by Flow, so that it is always right. */
export function supportWords(dangers: Danger[]): string[] {
  const harmed = dangers.some((d) => d === 'violence' || d === 'control' || d === 'sexual');
  return [
    'This is more than a communication issue, so Flow stopped here. Better words won’t solve it, and it isn’t yours to solve alone.',
    harmed ? 'If you’re being hurt, frightened, controlled or pushed into things, it is not your fault, however it started. You deserve to be safe.' : '',
    dangers.includes('self_harm') ? 'If you’re thinking about hurting yourself or ending your life, please tell someone today. It matters that you’re here, and there is someone to listen right now.' : '',
    dangers.includes('child') ? 'If you’re worried about a child, you don’t have to be certain to call. They can think it through with you.' : '',
  ].filter(Boolean);
}
