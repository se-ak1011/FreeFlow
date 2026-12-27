// Individual insights: reflects on one person's private writing, for that person only.
// Never reads shared or partner data, and nothing it produces is visible to the partner.
import { z } from 'zod';
import { ask, material, PRINCIPLES } from '../_shared/claude.ts';
import { claimRequest, serve } from '../_shared/http.ts';

const Input = z.object({
  prompt: z.string().trim().min(1).max(3000),
  include_journal: z.boolean(),
  include_reflections: z.boolean(),
  days: z.number().int().min(1).max(365),
});

const Insight = z.object({
  reflection: z.string().describe('A short, thoughtful response to what the person asked or shared.'),
  patterns: z.array(z.object({
    pattern: z.string(),
    evidence: z.string().describe('Where it shows up, with dates when available.'),
  })).describe('Recurring themes seen in at least two places. Empty if there is too little to go on. Up to 4.'),
  emotions: z.array(z.string()).describe('Emotional responses worth exploring, worded as possibilities. Up to 4.'),
  questions: z.array(z.string()).describe('Three open questions for further reflection.'),
  next_step: z.string().nullable().describe('One small optional step for personal growth, or null.'),
  safety: z.string().nullable(),
});

// Newest entries are kept whole until this is full; the app shows how many were used.
const MAX_CHARS = 120_000;

serve(Input, async (input, { db, admin, userId }) => {
  const since = new Date(Date.now() - input.days * 86_400_000).toISOString();
  const [journal, reflections] = await Promise.all([
    input.include_journal
      ? db.from('journal_entries').select('entry_date, title, body, category').gte('entry_date', since.slice(0, 10))
        .order('entry_date', { ascending: false }).limit(200)
      : { data: [], error: null },
    input.include_reflections
      ? db.from('reflections').select('created_at, kind, mood, body').gte('created_at', since)
        .order('created_at', { ascending: false }).limit(200)
      : { data: [], error: null },
  ]);
  const failure = journal.error ?? reflections.error;
  if (failure) throw failure;

  const entries = [
    ...journal.data!.map((e) => ({
      date: e.entry_date as string,
      text: `[${e.entry_date}] Journal${e.category ? ` (${e.category})` : ''}: ${e.title ? `${e.title}. ` : ''}${e.body}`,
    })),
    ...reflections.data!.map((r) => ({
      date: (r.created_at as string).slice(0, 10),
      text: `[${r.created_at.slice(0, 10)}] Reflection on ${r.kind}${r.mood ? `, mood ${r.mood}/5` : ''}: ${r.body}`,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  let size = 0;
  const used = entries.filter((e) => (size += e.text.length) <= MAX_CHARS);

  await claimRequest({ db, admin, userId }, 'personal_insight');
  const insight = await ask({
    feature: 'personal_insight',
    system: `${PRINCIPLES}\n\nYour task: support one person's private self-reflection. You are not a therapist and do not act as one. You hear only one side, so do not judge or explain the absent partner; stay with the reader's own experience, needs and choices.`,
    schema: Insight,
    input: [
      material('private_entries', used.map((e) => e.text).join('\n\n') || 'None included.'),
      material('what_i_want_to_explore', input.prompt),
    ].join('\n\n'),
  });

  const { data, error } = await admin
    .from('ai_insights')
    .insert({
      user_id: userId,
      prompt: input.prompt,
      result: { ...insight, entries_used: used.length, entries_found: entries.length },
    })
    .select()
    .single();
  if (error) throw error;
  return data;
});
