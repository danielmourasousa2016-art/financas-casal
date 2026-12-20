import { createClient } from '@supabase/supabase-js';

// Valores públicos do projeto Supabase, usados quando as variáveis da Vercel
// estão ausentes ou inválidas. A chave "publishable" é pública por natureza:
// a segurança dos dados vem das regras de Row Level Security.
const DEFAULT_URL = 'https://fftffvmkwayhrpetazim.supabase.co';
const DEFAULT_KEY = 'sb_publishable_80MJYI0-RafBwNdIyHI7hw_MrtU88uB';

/**
 * Limpa a URL do Supabase: tira espaços, aspas e qualquer caminho extra
 * (ex.: "/rest/v1/"), que causa o erro "Invalid path specified in request URL".
 */
function cleanUrl(raw: string | undefined): string | undefined {
  const value = raw?.trim().replace(/^["']|["']$/g, '');
  if (!value) return undefined;
  try {
    const parsed = new URL(value.startsWith('http') ? value : `https://${value}`);
    return parsed.origin;
  } catch {
    return undefined;
  }
}

function cleanKey(raw: string | undefined): string | undefined {
  const value = raw?.trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
  return value || undefined;
}

const url = cleanUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? DEFAULT_URL;
const anonKey = cleanKey(import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? DEFAULT_KEY;

/** true quando as variáveis do Supabase não foram configuradas. */
export const supabaseMissingConfig = !url || !anonKey;

// Apenas a URL e a chave pública (anon) ficam no app. A segurança dos dados vem do RLS.
export const supabase = createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  realtime: { params: { eventsPerSecond: 10 } },
});
