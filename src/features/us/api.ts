import { run, supabase } from '@/lib/supabase';
import type {
  CheckIn, CheckInResponse, CommunicationProfile, Conversation, ConversationMessage, ConversationResponse,
  Goal, Interpretation, ProfileField, Rating, Submission,
} from '@/lib/types';

const now = () => new Date().toISOString();

// Communication profiles: both are readable, only your own is writable.
export const communicationProfiles = () =>
  run(supabase.from('communication_profiles').select('*').returns<CommunicationProfile[]>());
export const saveCommunicationProfile = (user_id: string, fields: Record<ProfileField, string>) =>
  run(supabase.from('communication_profiles').upsert({ user_id, ...fields }));

// Interpreter
export const interpretations = () =>
  run(supabase.from('interpretations').select('*').order('created_at', { ascending: false }).limit(50).returns<Interpretation[]>());
export const interpretation = async (id: string) =>
  (await supabase.from('interpretations').select('*').eq('id', id).maybeSingle<Interpretation>().throwOnError()).data;
export const shareInterpretation = (id: string, shared: boolean) =>
  run(supabase.from('interpretations').update({ shared }).eq('id', id));
export const deleteInterpretation = (id: string) => run(supabase.from('interpretations').delete().eq('id', id));

/** Who has submitted answers to what. Never contains the answers themselves. */
export const submissions = () => run(supabase.rpc('submission_status')) as Promise<Submission[]>;

// Guided conversations
export const conversations = () =>
  run(supabase.from('conversations').select('*').order('created_at', { ascending: false }).returns<Conversation[]>());
export const startConversation = async (relationship_id: string, title: string, questions: string[]) =>
  (await run(supabase.from('conversations').insert({ relationship_id, title, questions }).select('id').single<{ id: string }>())).id;
export async function conversation(id: string) {
  const [row, responses, messages] = await Promise.all([
    supabase.from('conversations').select('*').eq('id', id).maybeSingle<Conversation>().throwOnError(),
    run(supabase.from('conversation_responses').select('user_id, answers, submitted_at').eq('conversation_id', id).returns<ConversationResponse[]>()),
    run(supabase.from('conversation_messages').select('id, author_id, body, created_at').eq('conversation_id', id)
      .order('created_at').returns<ConversationMessage[]>()),
  ]);
  return { row: row.data, responses, messages };
}
/** Saves answers. Submitting locks them and reveals both sides once the partner has submitted too. */
export const saveAnswers = (relationship_id: string, conversation_id: string, user_id: string, answers: string[], submit: boolean) =>
  run(supabase.from('conversation_responses')
    .upsert({ relationship_id, conversation_id, user_id, answers, submitted_at: submit ? now() : null })
    .select('user_id').single());
export const sendMessage = (relationship_id: string, conversation_id: string, body: string) =>
  run(supabase.from('conversation_messages').insert({ relationship_id, conversation_id, body }));
export const setConversationDone = (id: string, done: boolean) =>
  run(supabase.from('conversations').update({ completed_at: done ? now() : null }).eq('id', id));
export const deleteConversation = (id: string) => run(supabase.from('conversations').delete().eq('id', id).select('id').single());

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
