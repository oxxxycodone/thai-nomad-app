import { createClient } from '@supabase/supabase-js'

/** Убирает пробелы и обрамляющие кавычки из значений .env */
function stripEnv(v) {
  if (v == null) return ''
  let s = String(v).trim()
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    s = s.slice(1, -1).trim()
  }
  return s
}

function normalizeSupabaseUrl(raw) {
  const u = stripEnv(raw)
  if (!u) return ''
  if (u.startsWith('http://') || u.startsWith('https://')) return u
  if (u.includes('.supabase.co')) return `https://${u.replace(/^\/+/, '')}`
  return `https://${u}.supabase.co`
}

const supabaseUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL)
const supabaseAnonKey = stripEnv(import.meta.env.VITE_SUPABASE_ANON_KEY)

/** true, если в .env заданы оба значения (после нормализации) */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

/** Заглушка: валидный URL и непустой ключ, чтобы createClient не падал при импорте модуля */
const FALLBACK_URL = 'https://placeholder.supabase.co'
const FALLBACK_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0'

function createSafeClient() {
  try {
    if (!isSupabaseConfigured) {
      console.warn(
        '[ThaiNomad] В .env задайте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY, затем перезапустите dev-сервер.',
      )
      return createClient(FALLBACK_URL, FALLBACK_KEY)
    }
    return createClient(supabaseUrl, supabaseAnonKey)
  } catch (e) {
    console.error('[ThaiNomad] Ошибка createClient(Supabase):', e)
    return createClient(FALLBACK_URL, FALLBACK_KEY)
  }
}

export const supabase = createSafeClient()
