import { run, supabase } from '@/lib/supabase';
import type {
  Bridge, BridgeWords, CheckIn, CheckInResponse, CommunicationProfile, Goal, ProfileField, Rating, Submission, Suggestion, SuggestionNote,
} from '@/lib/types';

const now = () => new Date().toISOString();

// Communication profiles: both are readable, only your own is writable.
export const communicationProfiles = () =>
  run(supabase.from('communication_profiles').select('*').returns<CommunicationProfile[]>());
export const saveCommunicationProfile = (user_id: string, fields: Record<ProfileField, string>) =>
  run(supabase.from('communication_profiles').upsert({ user_id, ...fields }));

// Bridges. Only your own side is ever in here.
export const bridges = () =>
  run(supabase.from('bridges')
    .select('id, topic, created_by, created_at, opened_at, finished_at, result, bridge_sides(happened, feelings, needs, sent_at, say, help)')
    .order('created_at', { ascending: false }).limit(50).returns<Bridge[]>());
export const startBridge = async (relationship_id: string, topic: string) =>
  (await run(supabase.from('bridges').insert({ relationship_id, topic }).select('id').single<{ id: string }>())).id;
export async function saveSide(relationship_id: string, bridge_id: string, me: string, words: BridgeWords) {
  const changed = await run(supabase.from('bridge_sides').update(words).eq('bridge_id', bridge_id).eq('user_id', me).select('bridge_id'));
  if (!changed.length) await run(supabase.from('bridge_sides').insert({ bridge_id, relationship_id, ...words }));
}
export const hideBridgeNote = (bridge: string) => run(supabase.rpc('hide_bridge_note', { bridge }));
export const deleteBridge = (id: string) => run(supabase.from('bridges').delete().eq('id', id));

// Suggestions
export const suggestions = () =>
  run(supabase.from('suggestions')
    .select('id, title, note, day, starts, state, asks, talk, gone_for, created_by, asked_by, changed_by, changed_at, created_at, event_id, suggestion_notes(id, author_id, said, body, day, starts, created_at)')
    .order('changed_at', { ascending: false }).order('created_at', { referencedTable: 'suggestion_notes' }).limit(50).returns<Suggestion[]>());
export const suggest = (relationship_id: string, idea: Pick<Suggestion, 'title' | 'note' | 'day' | 'starts' | 'asks'> & Partial<Pick<Suggestion, 'talk'>>) => run(supabase.from('suggestions').insert({ ...idea, relationship_id }));
export const answerSuggestion = (suggestion: string, answer: SuggestionNote['said'], words: string, time: { day: string | null; starts: string | null } | null) =>
  run(supabase.rpc('answer_suggestion', { suggestion, answer, words, new_day: time?.day ?? null, new_time: time?.starts ?? null }));
/** Off Home. Gone for good once nobody has to read or answer it any more. */
export const peelSuggestion = (suggestion: string) => run(supabase.rpc('peel_suggestion', { suggestion }));
export const deleteSuggestion = (id: string) => run(supabase.from('suggestions').delete().eq('id', id));

/** Who has submitted answers to what. Never contains the answers themselves. */
export const submissions = () => run(supabase.rpc('submission_status')) as Promise<Submission[]>;

// Check-ins
export const checkIns = () =>
  run(supabase.from('check_ins').select('id, created_by, created_at').order('created_at', { ascending: false }).limit(50).returns<CheckIn[]>());
export const startCheckIn = async (relationship_id: string) =>
  (await run(supabase.from('check_ins').insert({ relationship_id }).select('id').single<{ id: string }>())).id;
export const checkInResponses = (id: string) =>
  run(supabase.from('check_in_responses').select('*').eq('check_in_id', id).returns<CheckInResponse[]>());
export type CheckInDraft = Omit<CheckInResponse, 'user_id' | 'submitted_at'>;
export const saveCheckIn = (relationship_id: string, check_in_id: string, user_id: string, draft: CheckInDraft, submit: boolean) =>
  run(supabase.from('check_in_responses')
    .upsert({ relationship_id, check_in_id, user_id, ...draft, submitted_at: submit ? now() : null })
    .select('user_id').single());
export const deleteCheckIn = (id: string) => run(supabase.from('check_ins').delete().eq('id', id).select('id').single());

// Goals and agreements
export const goals = () =>
  run(supabase.from('goals')
    .select('id, kind, category, title, description, target_on, status, goal_commitments(id, body, assigned_to, done_at), goal_reviews(id, author_id, rating, note, created_at)')
    .order('created_at', { ascending: false })
    .order('created_at', { referencedTable: 'goal_commitments' })
    .order('created_at', { referencedTable: 'goal_reviews', ascending: false })
    .returns<Goal[]>());
export type GoalDraft = Pick<Goal, 'kind' | 'category' | 'title' | 'description' | 'target_on'> & { id?: string };
export async function saveGoal(relationship_id: string, { id, ...values }: GoalDraft): Promise<string> {
  const query = id ? supabase.from('goals').update(values).eq('id', id) : supabase.from('goals').insert({ ...values, relationship_id });
  return (await run(query.select('id').single<{ id: string }>())).id;
}
export const setGoalStatus = (id: string, status: Goal['status']) => run(supabase.from('goals').update({ status }).eq('id', id));
export const deleteGoal = (id: string) => run(supabase.from('goals').delete().eq('id', id));
export const addCommitment = (relationship_id: string, goal_id: string, body: string, assigned_to: string | null) =>
  run(supabase.from('goal_commitments').insert({ relationship_id, goal_id, body, assigned_to }));
export const setCommitmentDone = (id: string, done: boolean) =>
  run(supabase.from('goal_commitments').update({ done_at: done ? now() : null }).eq('id', id));
export const deleteCommitment = (id: string) => run(supabase.from('goal_commitments').delete().eq('id', id));
export const reviewGoal = (relationship_id: string, goal_id: string, rating: Rating, note: string) =>
  run(supabase.from('goal_reviews').insert({ relationship_id, goal_id, rating, note }));
