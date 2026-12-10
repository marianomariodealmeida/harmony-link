import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Browser Supabase client. Only the public anon key is ever present here.
 * Every table is protected by Row Level Security; privileged operations run
 * in security-definer RPCs or Edge Functions with the service role.
 */
export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
export const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
      global: {
        headers: {
          'x-application-name': 'harmony-link-web',
        },
      },
    })
  : null;

/** OAuth / magic-link redirect target that works on GitHub Pages and localhost. */
export function authRedirectUrl() {
  return `${window.location.origin}${window.location.pathname}#/entrar`;
}
