import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { storage } from './storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const isConfigured = Boolean(url && key);

export const supabase = createClient(url || 'http://not-configured.invalid', key || 'not-configured', {
  auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

// Timers pause in the background on phones, so refresh the session only while active.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}

/** Unwraps a Supabase result, throwing on error. */
export async function run<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (error) throw error;
  return data as NonNullable<T>;
}
