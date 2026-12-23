import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Browser Supabase client. Only the public anon key is ever present here.
 * Every table is protected by Row Level Security; privileged operations run
 * in security-definer RPCs or Edge Functions with the service role.
 */
const FALLBACK_SUPABASE_URL = 'https://amnvgqkjaiafeawaahyz.supabase.co';
const FALLBACK_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFtbnZncWtqYWlhZmVhd2FhaHl6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5ODMxOTAsImV4cCI6MjExMzU1OTE5MH0.wOpRfIgZi8XLwv3JRkzJ-moEKC9m_pVKjN3BTCON0Sc';

// Projeto Harmony Conecta fixo: variáveis antigas do GitHub (backend pausado) não devem sobrescrever.
export const supabaseUrl = FALLBACK_SUPABASE_URL;
export const supabaseAnonKey = FALLBACK_SUPABASE_ANON_KEY;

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
          'x-application-name': 'harmony-conecta-web',
        },
      },
    })
  : null;

/** OAuth / magic-link redirect target that works on GitHub Pages and localhost. */
export function authRedirectUrl() {
  return `${window.location.origin}${window.location.pathname}#/entrar`;
}
