// Sends one nudge to the phones of whoever it is for, by way of Expo, Google and Apple. Called by the database.
// Anyone may call it: it only takes the id of a nudge that is already there, and sends each of them once.
import { z } from 'zod';
import { asAdmin } from '../_shared/http.ts';
import { messageFor, wants, type Phone } from './message.ts';

const Input = z.object({ id: z.uuid() });
/** So long, what belongs together is waited for. */
const moment = 4000;
const later = 8000;

interface Ticket { status: string; id?: string; details?: { error?: string } }
async function ask<T>(what: 'send' | 'getReceipts', body: unknown): Promise<T | null> {
  try {
    const answer = await fetch(`https://exp.host/--/api/v2/push/${what}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
    const { data } = await answer.json();
    if (!data) console.error('Push service gave no answer', what, answer.status);
    return data ?? null;
  } catch { console.error('Push service not reached', what); return null; }
}

async function send(id: string): Promise<void> {
  const db = asAdmin();
  const { data: nudge, error } = await db.from('nudges').update({ pushed_at: new Date().toISOString() }).eq('id', id).is('pushed_at', null)
    .select('id, for_user, kind, title, body, url, tag, created_at').maybeSingle();
  if (error) { console.error('Nudge not found', error.code); return; }
  if (!nudge) return;
  let all = [nudge];
  if (nudge.tag.startsWith('many:')) {
    await new Promise((go) => setTimeout(go, moment));
    const { data } = await db.from('nudges').select('id, for_user, kind, title, body, url, tag, created_at').eq('for_user', nudge.for_user).eq('tag', nudge.tag)
      .gte('created_at', new Date(Date.now() - 120_000).toISOString()).order('created_at', { ascending: false }).order('id');
    // A newer one tells this one too.
    if (data?.length && data[0].id !== nudge.id) return;
    if (data?.length) all = data;
  }
  const { data: phones } = await db.from('push_phones').select('token, off, quiet_until, show').eq('user_id', nudge.for_user).returns<Phone[]>();
  const messages = (phones ?? []).filter((p) => wants(p, nudge.kind, Date.now())).map((p) => messageFor(p, all));
  if (!messages.length) return;
  const tickets = await ask<Ticket[]>('send', messages);
  if (!tickets) return;
  // Google and Apple answer a little later.
  const ids = tickets.flatMap((t) => (t.id ? [t.id] : []));
  if (ids.length) await new Promise((go) => setTimeout(go, later));
  const receipts = ids.length ? await ask<Record<string, Ticket>>('getReceipts', { ids }) : null;
  for (const [i, ticket] of tickets.entries()) {
    const last = (ticket.id && receipts?.[ticket.id]) || ticket;
    const phone = db.from('push_phones');
    const why = last.details?.error;
    if (last.status !== 'ok') console.error('Not pushed', why);
    // The app is gone from that phone.
    if (why === 'DeviceNotRegistered') await phone.delete().eq('token', messages[i].to);
    else await phone.update({ works: last.status === 'ok' }).eq('token', messages[i].to).neq('works', last.status === 'ok');
  }
}

Deno.serve(async (req) => {
  const input = Input.safeParse(await req.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  // The database hangs up after five seconds, and this takes longer.
  const work = send(input.data.id).catch((e) => console.error('Not sent', e?.name));
  (globalThis as { EdgeRuntime?: { waitUntil: (work: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil(work);
  return new Response(null, { status: 202 });
});
