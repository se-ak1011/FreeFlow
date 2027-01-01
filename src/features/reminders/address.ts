import { supabase } from '@/lib/supabase';

/** Where this phone can be reached, while someone is signed in on it. */
let address: string | null = null;
let works = false;
export const reached = () => !!address && works;
export const setAddress = (found: string, ok: boolean) => { address = found; works = ok; };
/** Before signing out: what comes next isn't for whoever has the phone then. */
export async function leavePhone() {
  const phone = address;
  address = null;
  if (!phone) return;
  try { await supabase.rpc('forget_phone', { phone }); } catch { /* The next one to sign in here takes it over. */ }
}
