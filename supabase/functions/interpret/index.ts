// Communication interpreter: explains a message in the light of both partners' profiles.
import { z } from 'zod';
import { ask, material, PRINCIPLES } from '../_shared/claude.ts';
import { claimRequest, serve } from '../_shared/http.ts';
import { loadCouple, profileOrGap } from '../_shared/profiles.ts';

const Input = z.object({
  direction: z.enum(['outgoing', 'incoming']),
  message: z.string().trim().min(1).max(6000),
  context: z.string().trim().max(3000).default(''),
});

const Interpretation = z.object({
  meaning: z.string().describe('What is being communicated: the central meaning, in two or three sentences.'),
  facts: z.array(z.string()).describe('What the text actually states. Up to 4.'),
  interpretations: z.array(z.string()).describe('Reasonable readings, worded as possibilities. Up to 4.'),
  assumptions: z.array(z.string()).describe('Things the text, the reader or you might be taking for granted without evidence. Up to 4.'),
  emotions: z.array(z.object({
    feeling: z.string().describe('One to three words.'),
    basis: z.string().describe('What in the message or context points to it, and the possible motivation.'),
    certainty: z.enum(['stated', 'likely', 'possible']),
  })).describe('Emotional context. Up to 4.'),
  reception: z.string().describe('How the person receiving the message might take it, tied to specific parts of their communication profile.'),
  misunderstandings: z.array(z.object({
    intended: z.string(),
    perceived: z.string(),
  })).describe('Gaps between intended and perceived meaning. Up to 3.'),
  not_overlooked: z.array(z.string()).describe('Important emotions, boundaries and accountability that must not get lost. Up to 4.'),
  clearer: z.array(z.object({
    approach: z.string().describe('Two to four words describing this version, such as "Direct and short".'),
    text: z.string().describe('Ready-to-send wording.'),
  })).describe('Two alternatives. Empty only if safety is set.'),
  safety: z.string().nullable(),
});

const SYSTEM = `${PRINCIPLES}

Your task: help the reader understand one message between the partners.

If direction is "outgoing", the reader wrote it and is working out how to say it. "clearer" offers other ways for the reader to say it. Keep the original meaning at full strength: do not remove a complaint, a boundary or a request to make it more pleasant, and do not add apologies or feelings the reader did not express.

If direction is "incoming", the partner wrote it and the reader is trying to understand it. "reception" describes how it may be landing with the reader, and "clearer" offers replies the reader could send to check the meaning or respond honestly.

If the message itself blames, insults or avoids responsibility, name that in "not_overlooked", whoever wrote it.`;

serve(Input, async (input, caller) => {
  const { me, partner, relationshipId } = await loadCouple(caller);
  await claimRequest(caller, 'interpret');

  const result = await ask({
    system: SYSTEM,
    schema: Interpretation,
    input: [
      `Direction: ${input.direction}`,
      material('reader_name', me.name),
      material('reader_profile', profileOrGap(me)),
      material('partner_name', partner?.name ?? 'Partner (not connected yet)'),
      'Pronouns: nobody has told you either person\'s gender. Write the partner\'s name or "they", never "he" or "she", unless the context or message below uses that pronoun for them.',
      material('partner_profile', profileOrGap(partner)),
      material('context', input.context || 'None given.'),
      material('message', input.message),
    ].join('\n\n'),
  });

  const { data, error } = await caller.admin
    .from('interpretations')
    .insert({ author_id: caller.userId, relationship_id: relationshipId, ...input, result })
    .select()
    .single();
  if (error) throw error;
  return data;
});
