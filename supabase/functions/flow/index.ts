// Talking with Flow about anything in the app, from any page.
// The app gathers what the reader lets Flow look at, all of it things they can open themselves, and sends it along.
// It also carries out the actions, as the reader. The only thing stored is the answer, in their own talk, for if they left meanwhile.
import { z } from 'zod';
import { ask, material } from '../_shared/claude.ts';
import { claimRequest, serve } from '../_shared/http.ts';
import { Answer, LightAnswer, lightSystem, sound, system } from './brain.ts';

/** Good and much cheaper for everyday jobs. */
const LIGHT = 'claude-haiku-5-5';

const Input = z.object({
  /** What is in the app, in words. */
  about: z.string().trim().min(1).max(45_000),
  turns: z.array(z.object({ from: z.enum(['me', 'flow']), text: z.string().trim().min(1).max(4000) })).min(1).max(30),
});

serve(Input, async (input, caller) => {
  await claimRequest(caller, 'flow');
  // The moment comes first in what the app sends, and changes with the clock and the page. Everything after it often stays the same during a talk.
  const [moment, ...rest] = input.about.split('\n\n');
  const about = [
    // Kept for a few minutes too, for the next message.
    { type: 'text' as const, text: material('the_app_right_now', rest.join('\n\n') || 'Nothing to see.'), cache_control: { type: 'ephemeral' as const } },
    { type: 'text' as const, text: material('the_moment', moment) },
    { type: 'text' as const, text: material('conversation', input.turns.map((t) => `${t.from === 'me' ? 'Reader' : 'You'}: ${t.text}`).join('\n\n')) },
  ];
  // Small jobs can go to a lighter Claude first. It hands on what deserves more thought, and so does anything that isn't sound.
  if (Deno.env.get('FLOW_LIGHT') === 'on') {
    try {
      const { pass_on, ...answer } = await ask({ feature: 'flow', talk: true, effort: 'medium', model: LIGHT, system: lightSystem, schema: LightAnswer, input: about });
      if (sound({ pass_on, ...answer }, input.about)) return answer;
    } catch (error) {
      console.error('The lighter Claude gave no answer', error instanceof Error ? error.name : '');
    }
  }
  return await ask({ feature: 'flow', talk: true, effort: 'low', system, schema: Answer, input: about });
});
