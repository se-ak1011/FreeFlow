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

/** The talk that an answer belongs to, for functions that are talked with. */
const Talk = z.object({ talk: z.object({ id: z.uuid(), ask: z.string().min(1).max(60) }) });

/** Puts an answer away in the caller's own talk, so that it is there if the app was closed meanwhile. The app takes it out. */
async function putAway(body: unknown, caller: Caller, answer: object): Promise<void> {
  const { data } = Talk.safeParse(body);
  if (!data) return;
  // Not if they asked something else since.
  const { error } = await caller.admin.from('flow_talks').update({ answer: { id: data.talk.ask, ...answer } })
    .eq('id', data.talk.id).eq('user_id', caller.userId).eq('asked->>id', data.talk.ask).abortSignal(AbortSignal.timeout(5000));
  if (error) console.error('Answer not put away', error.code);
}

/** Lets work go on when the phone that asked has gone. */
const goOn = (work: Promise<unknown>) => (globalThis as { EdgeRuntime?: { waitUntil: (work: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil(work);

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
      const body = await req.json().catch(() => null);
      const input = schema.safeParse(body);
      if (!input.success) throw new AppError('invalid_input', 400);
      const work = handler(input.data, caller).then(async (said) => {
        await putAway(body, caller, { said });
        return said;
      }, async (error) => {
        await putAway(body, caller, { error: error instanceof AppError ? error.code : 'internal' });
        throw error;
      });
      goOn(work.catch(() => {}));
      return reply(await work);
    } catch (error) {
      if (error instanceof AppError) return reply({ error: error.code }, error.status);
      // Log the failure only: request bodies hold private relationship content.
      const e = error as { name?: string; message?: string; code?: string };
      console.error('Unhandled error', e.name, e.code, e.message);
      return reply({ error: 'internal' }, 500);
    }
  });
}
