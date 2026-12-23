// Guided conversations: clarifies one person's wording, or maps where both partners stand.
import { z } from 'zod';
import { ask, material, PRINCIPLES } from '../_shared/claude.ts';
import { AppError, claimRequest, serve } from '../_shared/http.ts';
import { loadCouple, profileOrGap } from '../_shared/profiles.ts';

const Input = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('clarify'),
    question: z.string().trim().max(500),
    text: z.string().trim().min(1).max(4000),
  }),
  z.object({ action: z.literal('summarise'), conversation_id: z.uuid() }),
]);

const Clarification = z.object({
  meaning: z.string().describe('What the reader seems to be saying, in one or two sentences.'),
  clearer: z.string().describe('The same answer in clearer words, in the first person. Same strength, nothing added.'),
  watch_for: z.string().nullable().describe('One way the partner might misread the original, or null.'),
  safety: z.string().nullable(),
});

const Summary = z.object({
  agreements: z.array(z.string()).describe('Where both answers genuinely align. Empty if nowhere.'),
  differences: z.array(z.object({
    topic: z.string(),
    views: z.array(z.object({ name: z.string(), view: z.string() })).describe('One entry per partner, fair to each.'),
  })).describe('Where they differ, including differences one of them may be playing down.'),
  unspoken: z.array(z.string()).describe('Questions still open, or things one raised that the other did not address. Up to 3.'),
  next_step: z.string().describe('One small question or action to try together.'),
  safety: z.string().nullable(),
});

serve(Input, async (input, caller) => {
  const { me, partner } = await loadCouple(caller);

  if (input.action === 'clarify') {
    await claimRequest(caller, 'conversation_clarify');
    return await ask({
      system: `${PRINCIPLES}\n\nYour task: the reader is answering a question in a guided conversation and wants help saying what they mean before their partner sees it.`,
      schema: Clarification,
      input: [
        material('question', input.question),
        material('partner_profile', profileOrGap(partner)),
        material('answer', input.text),
      ].join('\n\n'),
    });
  }

  // RLS hides a partner's answers until both have submitted, so two visible,
  // submitted rows prove this conversation is ready to be compared.
  const [conversation, responses, messages] = await Promise.all([
    caller.db.from('conversations').select('title, questions').eq('id', input.conversation_id).maybeSingle(),
    caller.db.from('conversation_responses').select('user_id, answers').eq('conversation_id', input.conversation_id)
      .not('submitted_at', 'is', null),
    caller.db.from('conversation_messages').select('author_id, body').eq('conversation_id', input.conversation_id)
      .order('created_at', { ascending: false }).limit(100),
  ]);
  const failure = conversation.error ?? responses.error ?? messages.error;
  if (failure) throw failure;
  if (!conversation.data) throw new AppError('not_found', 404);
  if (responses.data!.length < 2) throw new AppError('not_ready', 409);

  await claimRequest(caller, 'conversation_summary');
  const nameOf = (id: string | null) => (id === me.id ? me.name : partner?.name ?? 'Partner');
  const answers = (conversation.data.questions as string[]).map((question, i) =>
    [`Question: ${question}`, ...responses.data!.map((r) => `${nameOf(r.user_id)}: ${r.answers[i] || '(no answer)'}`)].join('\n')
  ).join('\n\n');
  const discussion = messages.data!.reverse().map((m) => `${nameOf(m.author_id)}: ${m.body}`).join('\n');

  const summary = await ask({
    system: `${PRINCIPLES}\n\nYour task: both partners answered the same questions separately and will read your summary together. Show where they agree and differ. Be even-handed about people, not about harm: do not invent balance where one person describes being hurt. Refer to the partners by name instead of "you".`,
    schema: Summary,
    input: [
      material('topic', conversation.data.title),
      material('answers', answers),
      material('discussion', discussion || 'No discussion yet.'),
    ].join('\n\n'),
  });

  const { error } = await caller.admin
    .from('conversations')
    .update({ summary, summarised_at: new Date().toISOString() })
    .eq('id', input.conversation_id);
  if (error) throw error;
  return summary;
});
