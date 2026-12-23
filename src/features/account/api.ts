import { removeReceipts } from '@/features/business/api';
import { removePhotos } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { Invitation } from '@/lib/types';

const auth = async (result: Promise<{ error: unknown }>) => {
  const { error } = await result;
  if (error) throw error;
};

export const signIn = (email: string, password: string) =>
  auth(supabase.auth.signInWithPassword({ email: email.trim(), password }));

/** Returns true when the email still has to be confirmed with a code. */
export async function signUp(name: string, email: string, password: string): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(), password, options: { data: { display_name: name.trim() } },
  });
  if (error) throw error;
  return !data.session;
}

export const verifySignUp = (email: string, token: string) =>
  auth(supabase.auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'signup' }));
export const resendSignUp = (email: string) => auth(supabase.auth.resend({ email: email.trim(), type: 'signup' }));

export const requestReset = (email: string) => auth(supabase.auth.resetPasswordForEmail(email.trim()));
export const verifyReset = (email: string, token: string) =>
  auth(supabase.auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'recovery' }));
export const setPassword = (password: string) => auth(supabase.auth.updateUser({ password }));

export const signOut = () => auth(supabase.auth.signOut({ scope: 'local' }));
/** `alone`: nobody stays behind who still uses what was shared. */
export async function deleteAccount(alone: boolean, backgrounds: string[]) {
  await removeReceipts(alone ? 'all' : 'private');
  await removePhotos('backgrounds', backgrounds);
  await run(supabase.rpc('delete_my_account'));
  await supabase.auth.signOut({ scope: 'local' });
}

export const rename = (id: string, display_name: string) =>
  run(supabase.from('profiles').update({ display_name }).eq('id', id));

export const createInvitation = () => run(supabase.rpc('create_invitation')) as Promise<Invitation>;
export const acceptInvitation = (code: string) => run(supabase.rpc('accept_invitation', { invite_code: code }));
export async function leaveRelationship(alone: boolean) {
  if (alone) await removeReceipts('shared');
  await run(supabase.rpc('leave_relationship'));
}
export const setCheckInRhythm = (id: string, days: number) =>
  run(supabase.from('relationships').update({ check_in_every_days: days }).eq('id', id));
