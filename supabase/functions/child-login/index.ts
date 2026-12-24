// Turns a code that a parent made into an account for a child's own tablet. The account belongs to no email
// address and can only open that child's space; see child_devices in the database.
import { asAdmin, cors } from '../_shared/http.ts';

Deno.serve(async (req) => {
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { code } = (await req.json().catch(() => null)) ?? {};
    const given = typeof code === 'string' ? code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
    if (given.length !== 8) return reply({ error: 'invalid_code' }, 400);
    const admin = asAdmin();
    // First a look, so guessing never makes accounts. A code has a million million possibilities and lasts 15 minutes.
    const check = await admin.rpc('check_child_code', { given });
    if (check.error) throw check.error;
    if (!check.data) return reply({ error: 'invalid_code' }, 400);

    const email = `tablet-${crypto.randomUUID()}@child.invalid`;
    const password = `${crypto.randomUUID()}Aa1!`;
    const made = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: 'Tablet' } });
    if (made.error) throw made.error;
    // Uses the code up. Someone else may have been a moment faster.
    const claimed = await admin.rpc('claim_child_code', { given, device: made.data.user.id });
    if (claimed.error || !claimed.data) {
      await admin.auth.admin.deleteUser(made.data.user.id);
      if (claimed.error) throw claimed.error;
      return reply({ error: 'invalid_code' }, 400);
    }
    return reply({ email, password });
  } catch (error) {
    const e = error as { name?: string; message?: string; code?: string };
    console.error('Unhandled error', e.name, e.code, e.message);
    return reply({ error: 'internal' }, 500);
  }
});
