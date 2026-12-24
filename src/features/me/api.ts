import { removeWithVoice } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { Insight, JournalEntry, Reflection } from '@/lib/types';

// Everything here belongs to the signed-in person. The database enforces it.

const entryFields = 'id, entry_date, title, body, category';
export const journalEntries = () =>
  run(supabase.from('journal_entries').select(entryFields).order('entry_date', { ascending: false })
    .order('created_at', { ascending: false }).returns<JournalEntry[]>());
export const journalEntry = async (id: string) =>
  (await supabase.from('journal_entries').select(entryFields).eq('id', id).maybeSingle<JournalEntry>().throwOnError()).data;
export const saveJournalEntry = ({ id, ...values }: Omit<JournalEntry, 'id'> & { id?: string }) =>
  run(id ? supabase.from('journal_entries').update(values).eq('id', id) : supabase.from('journal_entries').insert(values));
export const deleteJournalEntry = (id: string) => removeWithVoice('journal_entries', id);

export const reflections = () =>
  run(supabase.from('reflections').select('id, kind, body, mood, created_at').order('created_at', { ascending: false }).returns<Reflection[]>());
export type ReflectionDraft = Pick<Reflection, 'kind' | 'body' | 'mood'> & { id?: string };
export const saveReflection = ({ id, ...values }: ReflectionDraft) =>
  run(id ? supabase.from('reflections').update(values).eq('id', id) : supabase.from('reflections').insert(values));
export const deleteReflection = (id: string) => run(supabase.from('reflections').delete().eq('id', id));

export const insights = () =>
  run(supabase.from('ai_insights').select('id, prompt, result, created_at').order('created_at', { ascending: false }).returns<Insight[]>());
export const deleteInsight = (id: string) => run(supabase.from('ai_insights').delete().eq('id', id));
