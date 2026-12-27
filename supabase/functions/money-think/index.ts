// Thinking a savings target through, before or instead of saving for it. Flow asks and suggests; it changes nothing itself.
// The app works out the numbers and sends them along, so that Flow never has to do sums. Only the answer is stored, in their own talk.
import { z } from 'zod';
import { ask, material, PRINCIPLES } from '../_shared/claude.ts';
import { claimRequest, serve } from '../_shared/http.ts';

const Input = z.object({
  /** What the household has, earns and saves for, in words. Targets are called T1, T2 and so on. */
  numbers: z.string().trim().min(1).max(12_000),
  /** The target it is about. Null: which of them should come first. */
  about: z.string().regex(/^T\d{1,3}$/).nullable(),
  turns: z.array(z.object({ from: z.enum(['me', 'flow']), text: z.string().trim().min(1).max(3000) })).max(30),
});

const Thought = z.object({
  reply: z.string().describe('One to three short sentences: what the answer or the numbers tell you. No question in here.'),
  question: z.string().nullable().describe('The one question that would help most now, or null when there is enough to go on.'),
  answers: z.array(z.string()).describe('Two to four likely answers to that question, of at most five words, in the first person, to tap. Empty without a question.'),
  suggestion: z.object({
    why: z.string().describe('One or two sentences on why this may suit them.'),
    changes: z.array(z.object({
      target: z.string().describe('T1, T2 and so on.'),
      page: z.enum(['present', 'future', 'generations']).nullable().describe('Where it moves to: present is now, future is later, generations is long term. Null to leave it.'),
      monthly: z.number().nullable().describe('What goes into it each month from now on, in pounds. Null to leave it.'),
    })),
  }).nullable().describe('A change to the plan they can accept with one tap, or null while you are still finding out.'),
  safety: z.string().nullable(),
});

serve(Input, async (input, caller) => {
  await claimRequest(caller, 'money_think');
  const topic = input.about ? `They want to think about ${input.about}.` : 'They want to know which of their targets should come first.';
  return await ask({
    feature: 'money_think',
    talk: true,
    system: `${PRINCIPLES}

Your task: help the reader think a savings target through, like a sensible friend at the kitchen table. ${topic} The goal is a decision they are at peace with, not saving as much as possible.

How to go about it:
- Find out what it is really for, before you judge anything. Then whether something they already have could do it, whether it is needed now, what happens if it waits, and whether a cheaper way would do, such as second-hand, refurbished, borrowed or repaired. Ask one question at a time, and only what the answers so far leave open. After two to four questions you usually know enough: then make a suggestion.
- Be honest about the numbers: how long it takes, and what it holds up. If it is easily affordable or clearly needed, say so and be done with it. Not every wish needs a debate.
- If it can wait, suggest moving it to later, and sending what went into it to something more urgent that is already on their list. Costly debt and a first safety net usually come before wishes. You may name those, but suggest changes to targets only.
- Keeping the plan exactly as it is, is a good outcome too. If they say they want it anyway, respect that, help them get there, and don't argue again.
- Never shame anyone for wanting or spending. Joy counts. So do health, disability, sensory needs, rest, work and children: treat what someone says they need for those as a need, and don't ask them to prove it.
- The household may share this plan. Don't take sides between partners. Where something belongs to the other partner or to both, suggest talking about it first.

Limits:
- You can't move, spend or see real money, and you must not say you did. A suggestion only changes the plan in the app, after they accept it.
- Use the numbers as given and don't calculate new ones beyond simple adding and taking away. If something isn't there, ask or say so. Never invent prices.
- All monthly amounts together may not become more than they are now plus what is left over each month. Never suggest an amount below zero.
- In what you write, call targets by their name, never T1 or T2.
- This is not financial advice. Name no products, shops, lenders or investments, and never suggest borrowing. If bills can't be paid or debts are growing, say kindly that free debt advice exists, such as MoneyHelper or StepChange in the UK.`,
    schema: Thought,
    input: [
      material('numbers', input.numbers),
      material('conversation', input.turns.map((t) => `${t.from === 'me' ? 'Reader' : 'You'}: ${t.text}`).join('\n\n') || 'Nothing said yet.'),
    ].join('\n\n'),
  });
});
