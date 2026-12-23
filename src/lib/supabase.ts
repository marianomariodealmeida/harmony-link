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

/** Upload an image data URL to a public bucket under the user's folder. */
export async function uploadPublicImage(
  bucket: 'avatars' | 'church-photos',
  dataUrl: string,
): Promise<string> {
  if (!supabase) throw new Error('Serviço indisponível no momento.');
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Entre para enviar arquivos.');
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${auth.user.id}/${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error(`Não foi possível enviar a imagem: ${error.message}`);
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** Upload a portfolio video to the private bucket; returns a signed URL. */
export async function uploadPortfolioVideo(file: File): Promise<string> {
  if (!supabase) throw new Error('Serviço indisponível no momento.');
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Entre para enviar arquivos.');
  const extension = file.name.split('.').pop()?.toLowerCase() || 'mp4';
  const path = `${auth.user.id}/${Date.now()}.${extension}`;
  const { error } = await supabase.storage
    .from('portfolio')
    .upload(path, file, { contentType: file.type || 'video/mp4', upsert: true });
  if (error) throw new Error(`Não foi possível enviar o vídeo: ${error.message}`);
  const { data, error: signError } = await supabase.storage
    .from('portfolio')
    .createSignedUrl(path, 60 * 60 * 24 * 365);
  if (signError || !data) throw new Error('Vídeo enviado, mas não foi possível gerar o link.');
  return data.signedUrl;
}
