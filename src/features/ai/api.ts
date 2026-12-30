import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { PutAway } from '@/features/flow/talks';
import type { Consult, FlowAnswer, Insight, Prepared, ReceiptReading, SnapReading, Thought } from '@/lib/types';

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

/** Hands in your side for good. Answers nothing: what came of it is on the page, for as far as you may know. */
export const crossBridge = (bridge_id: string) => call<object>('bridge', { bridge_id });

export const personalInsight = (input: {
  prompt: string; include_journal: boolean; include_reflections: boolean; days: number;
}) => call<Insight>('personal-insight', input);

export const readReceipt = (path: string) => call<ReceiptReading>('read-receipt', { path });

/** `photos` are JPEGs in base64. The server doesn't keep them. */
export const readSnap = (input: { photos: string[]; today: string; reader: string; partner: string | null; money: boolean; businesses: string[]; here: string | null; known: string }) => call<SnapReading>('snap', input);

/** With `talk`, the server also puts the answer away there, for if the app is closed before it comes. */
export const thinkThrough = (input: { talk: PutAway; numbers: string; about: string | null; turns: { from: 'me' | 'flow'; text: string }[] }) => call<Thought>('money-think', input);

/** `arranged`: the talk that was asked for, if there is one. */
export const prepareTalk = (input: { talk: PutAway; arranged: string | null; turns: { from: 'me' | 'flow'; text: string }[] }) => call<Prepared>('talk-prepare', input);

export const consult = (input: { talk: PutAway; about: string; photos: { path: string; label: string }[]; web: boolean; turns: { from: 'me' | 'flow'; text: string }[] }) => call<Consult>('business-consult', input);

export const talkToFlow = (input: { talk: PutAway; about: string; turns: { from: 'me' | 'flow'; text: string }[] }) => call<FlowAnswer>('flow', input);
