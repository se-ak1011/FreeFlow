import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/** An error the app knows how to explain. `code` is matched in src/features/ai/api.ts. */
export class AppError extends Error {
  constructor(readonly code: string, readonly status: number) {
    super(code);
  }
}

export interface Caller {
  userId: string;
  /** Acts as the caller, so Row Level Security decides what can be read. Use for all reads. */
  db: SupabaseClient;
  /** Bypasses Row Level Security. Only for saving AI output and counting usage. */
  admin: SupabaseClient;
}

function apiKey(legacy: string, current: string): string {
  const keys = Deno.env.get(current);
  const key = keys ? JSON.parse(keys).default : Deno.env.get(legacy);
  if (!key) throw new Error(`Neither ${current} nor ${legacy} is set`);
  return key;
}

/** Bypasses Row Level Security. */
export const asAdmin = () => createClient(Deno.env.get('SUPABASE_URL')!, apiKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'), { auth: { persistSession: false, autoRefreshToken: false } });

async function identify(req: Request): Promise<Caller> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
  if (!token) throw new AppError('not_authenticated', 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = { persistSession: false, autoRefreshToken: false };
  const db = createClient(url, apiKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS'), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth,
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new AppError('not_authenticated', 401);

  return { userId: data.user.id, db, admin: asAdmin() };
}

/** Counts a request against the caller's daily allowance, or refuses it. `extra` lets something important go on a little longer. */
export async function claimRequest(caller: Caller, feature: string, extra = 0): Promise<void> {
  const { data, error } = await caller.admin.rpc('claim_ai_request', {
    for_user: caller.userId,
    for_feature: feature,
    daily_limit: Number(Deno.env.get('AI_DAILY_LIMIT') ?? 40) + extra,
  });
  if (error) throw error;
  if (!data) throw new AppError('daily_limit', 429);
}

/** Wraps a function with CORS, authentication, input validation and error mapping. */
export function serve<T extends z.ZodType>(
  schema: T,
  handler: (input: z.infer<T>, caller: Caller) => Promise<unknown>,
): void {
  Deno.serve(async (req) => {
    const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    try {
      const caller = await identify(req);
      const input = schema.safeParse(await req.json().catch(() => null));
      if (!input.success) throw new AppError('invalid_input', 400);
      return reply(await handler(input.data, caller));
    } catch (error) {
      if (error instanceof AppError) return reply({ error: error.code }, error.status);
      // Log the failure only: request bodies hold private relationship content.
      const e = error as { name?: string; message?: string; code?: string };
      console.error('Unhandled error', e.name, e.code, e.message);
      return reply({ error: 'internal' }, 500);
    }
  });
}
