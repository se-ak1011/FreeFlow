import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Clarification, Consult, ConversationSummary, Direction, FlowAnswer, Insight, Interpretation, ReceiptReading, Thought } from '@/lib/types';

/** Calls an AI Edge Function. The app never talks to Anthropic directly and never holds the key. */
async function call<T>(name: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error instanceof FunctionsHttpError) {
    const reply = await (error.context as Response).json().catch(() => null);
    throw Object.assign(new Error('AI request failed'), { code: reply?.error });
  }
  if (error) throw error;
  return data as T;
}

export const interpret = (input: { direction: Direction; message: string; context: string }) =>
  call<Interpretation>('interpret', input);

export const clarify = (question: string, text: string) =>
  call<Clarification>('conversation-assist', { action: 'clarify', question, text });

export const summariseConversation = (conversation_id: string) =>
  call<ConversationSummary>('conversation-assist', { action: 'summarise', conversation_id });

export const personalInsight = (input: {
  prompt: string; include_journal: boolean; include_reflections: boolean; days: number;
}) => call<Insight>('personal-insight', input);

export const readReceipt = (path: string) => call<ReceiptReading>('read-receipt', { path });

export const thinkThrough = (input: { numbers: string; about: string | null; turns: { from: 'me' | 'flow'; text: string }[] }) => call<Thought>('money-think', input);

export const consult = (input: { about: string; photos: { path: string; label: string }[]; web: boolean; turns: { from: 'me' | 'flow'; text: string }[] }) => call<Consult>('business-consult', input);

export const talkToFlow = (input: { about: string; turns: { from: 'me' | 'flow'; text: string }[] }) => call<FlowAnswer>('flow', input);
