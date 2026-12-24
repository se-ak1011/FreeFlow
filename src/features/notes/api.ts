import { removeWithVoice } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { QuickNote } from '@/lib/types';

/** Your private notes and the ones the two of you share. The database leaves out your partner's private ones. */
export const quickNotes = () =>
  run(supabase.from('quick_notes').select('id, owner_id, relationship_id, body, created_by, created_at, voice_path')
    .order('created_at', { ascending: false }).returns<QuickNote[]>());

export interface NoteValues { id?: string; body: string; shared: boolean; voice: string | null }
export function saveQuickNote({ id, body, shared, voice }: NoteValues, me: string, relationshipId: string) {
  const values = { body, voice_path: voice, owner_id: shared ? null : me, relationship_id: shared ? relationshipId : null };
  return run(id ? supabase.from('quick_notes').update(values).eq('id', id) : supabase.from('quick_notes').insert(values));
}
export const deleteQuickNote = (id: string) => removeWithVoice('quick_notes', id);
