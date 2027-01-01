import { FunctionsHttpError } from '@supabase/supabase-js';
import { removeBusinessFiles } from '@/features/business/api';
import { forgetFace } from '@/features/profile/api';
import { removePhotos } from '@/lib/photos';
import { forgetRewards } from '@/features/home/rewards';
import { leavePhone } from '@/features/reminders/address';
import { run, supabase } from '@/lib/supabase';
import type { Invitation, SpaceKind } from '@/lib/types';

const auth = async (result: Promise<{ error: unknown }>) => {
  const { error } = await result;
  if (error) throw error;
};

export const signIn = (email: string, password: string) =>
  auth(supabase.auth.signInWithPassword({ email: email.trim(), password }));

/** On a child's own tablet: turns the code from a parent into an account that only opens that child's space. */
export async function connectTablet(code: string) {
  const { data, error } = await supabase.functions.invoke<{ email: string; password: string }>('child-login', { body: { code } });
  if (error instanceof FunctionsHttpError) {
    const reply = await (error.context as Response).json().catch(() => null);
    throw Object.assign(new Error('Connecting failed'), { code: reply?.error });
  }
  if (error) throw error;
  await signIn(data!.email, data!.password);
}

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

/** Emails a code to sign in with. Whether there is such an account stays unsaid. */
export async function requestCode(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
  if (error && error.code !== 'otp_disabled') throw error;
}
export const signInWithCode = (email: string, token: string) =>
  auth(supabase.auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'email' }));
export const setPassword = (password: string) => auth(supabase.auth.updateUser({ password }));

export const signOut = async () => { await leavePhone(); return auth(supabase.auth.signOut({ scope: 'local' })); };
/** Files aren't removed together with the rows that mention them, so clear them before leaving. What the other one still uses stays. `space`: only what is in that one. */
async function removeFiles(which: 'private' | 'shared' | 'all', space?: string) {
  const paths = async (table: string, fields = 'voice_path', whole = false) =>
    (await run(supabase.from(table).select(fields).filter(space && !whole ? 'relationship_id' : 'id', space && !whole ? 'eq' : 'not.is', space && !whole ? space : null).or(fields.split(', ').map((f) => `${f}.not.is.null`).join()).returns<Record<string, string | null>[]>())).flatMap((row) => Object.values(row)).filter((path) => path !== null);
  const notes = await run(supabase.from('quick_notes').select('owner_id, relationship_id, voice_path').not('voice_path', 'is', null).returns<{ owner_id: string | null; relationship_id: string | null; voice_path: string }[]>());
  const voice = notes.filter((n) => which === 'all' || (which === 'private') === Boolean(n.owner_id)).filter((n) => !space || !n.relationship_id || n.relationship_id === space).map((n) => n.voice_path);
  if (which !== 'shared') voice.push(...await paths('journal_entries', 'voice_path', true));
  if (which !== 'private') {
    voice.push(...(await Promise.all([paths('tasks', 'voice_path, outcome_voice_path'), paths('events'), paths('household_notes')])).flat());
    await removePhotos('kids', await paths('kid_items', 'path'));
  }
  await removePhotos('voice', voice);
}

/** `alone`: nobody stays behind who still uses what was shared. `own`: the space of a housemate that is only theirs, which goes too. */
export async function deleteAccount(alone: boolean, me: string, backgrounds: string[], own?: string) {
  await removeBusinessFiles(alone ? 'all' : 'private', me);
  await removeFiles(alone ? 'all' : 'private');
  if (!alone && own) { await removeBusinessFiles('shared', me, own); await removeFiles('shared', own); }
  await removePhotos('backgrounds', backgrounds);
  await forgetRewards();
  await forgetFace(me);
  await run(supabase.rpc('delete_my_account'));
  await supabase.auth.signOut({ scope: 'local' });
}

export const createInvitation = () => run(supabase.rpc('create_invitation')) as Promise<Invitation>;
export const joinSpace = (code: string, kind: SpaceKind) => run(supabase.rpc('join_space', { invite_code: code, as_kind: kind }));
/** Gets things ready for how someone wants to use the app. Nothing of theirs gets lost. */
export const openSpace = (kind: SpaceKind) => run(supabase.rpc('open_space', { as_kind: kind }));
/** The same, with a code for the other one straight away. */
export const openWith = async (kind: SpaceKind) => { await openSpace(kind); if (kind !== 'solo') await createInvitation(); };
export async function leaveRelationship(alone: boolean, me: string, space: string) {
  if (alone) { await removeBusinessFiles('shared', me, space); await removeFiles('shared', space); }
  await forgetRewards();
  await run(supabase.rpc('leave_relationship'));
}
export const setCheckInRhythm = (id: string, days: number) =>
  run(supabase.from('relationships').update({ check_in_every_days: days }).eq('id', id));
