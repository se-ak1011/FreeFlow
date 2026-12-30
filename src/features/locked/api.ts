import type { Proof } from '@/features/account/proof';
import { run, supabase } from '@/lib/supabase';

/** Only the page that shows them holds these, and only while it is open: they never go into the app's other data. */
export interface LockedNote { id: string; title: string; body: string; shared: boolean; mine: boolean }

/** The database answers with what is wrong instead of failing, so that it can count wrong tries. */
async function ask(name: string, values: Record<string, unknown>): Promise<LockedNote[]> {
  const { error, notes } = (await run(supabase.rpc(name, values))) as { error?: string; notes?: LockedNote[] };
  if (error) throw Object.assign(new Error('Still locked'), { code: error });
  return notes!.sort((a, b) => a.title.localeCompare(b.title));
}

export const hasPin = () => run(supabase.rpc('has_locked_pin')) as Promise<boolean>;
export const openNotes = (pin: string) => ask('open_locked_notes', { pin });
export const setPin = (proof: Proof, pin: string) => (proof === 'easy' ? ask('choose_pin', { pin }) : proof === 'code' ? ask('set_locked_pin_by_email', { pin }) : ask('set_locked_pin', { password: proof.password, pin }));
export const saveNote = (pin: string, { id, title, body, shared }: Omit<LockedNote, 'id' | 'mine'> & { id?: string }) =>
  ask('save_locked_note', { pin, note: id ?? null, title, body, shared });
export const deleteNote = (pin: string, note: string) => ask('delete_locked_note', { pin, note });
